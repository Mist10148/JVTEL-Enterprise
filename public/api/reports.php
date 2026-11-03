<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);
$user = Auth::requireFeature('reports', 'view');
$report = trim($_GET['report'] ?? '');
$businessId = (int) $user['business_id'];
$from = reportDate($_GET['from'] ?? date('Y-m-01'));
$to = reportDate($_GET['to'] ?? date('Y-m-d'));
if ($from > $to) {
    Response::error('Start date must be on or before end date');
}
$db = Database::connect();

if (in_array($report, ['profit_by_product', 'staff_performance', 'income_statement', 'tax_summary', 'cash_flow'], true)
    && !in_array($user['role'], ['owner', 'manager', 'bookkeeper'], true)) {
    Response::error('You do not have access to this report', 403);
}
if (in_array($report, ['income_statement', 'balance_sheet', 'ar_aging', 'tax_summary', 'cash_flow'], true)
    && !in_array($user['role'], ['owner', 'bookkeeper'], true)) {
    Response::error('You do not have access to financial reports', 403);
}
if (!in_array($report, ['sales_summary', 'profit_by_product', 'staff_performance', 'technician_performance', 'payment_methods', 'inventory', 'repairs', 'income_statement', 'balance_sheet', 'ar_aging', 'tax_summary', 'cash_flow'], true)) {
    Response::error('Unknown report type');
}

if ($report === 'sales_summary') {
    $stmt = $db->prepare(
        "SELECT COUNT(*) AS transaction_count, COALESCE(SUM(total),0) AS sales_total,
                COALESCE(SUM(subtotal),0) AS subtotal, COALESCE(SUM(discount),0) AS discounts,
                COALESCE(SUM(tax),0) AS tax
         FROM sales WHERE business_id = ? AND status = 'completed'
           AND created_at >= ?::date AND created_at < (?::date + interval '1 day')"
    );
    $stmt->execute([$businessId, $from, $to]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetch()]);
}

if ($report === 'profit_by_product') {
    $stmt = $db->prepare(
        "SELECT p.id AS product_id, p.sku, p.name, c.name AS category,
                SUM(i.qty) AS units_sold,
                SUM(i.line_total) AS net_sales,
                SUM(i.qty * i.unit_cost) AS cost_of_goods,
                SUM(i.line_total - i.qty * i.unit_cost) AS gross_profit
         FROM sale_items i JOIN sales s ON s.id = i.sale_id AND s.business_id = i.business_id
         JOIN products p ON p.id = i.product_id AND p.business_id = i.business_id
         LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
         WHERE i.business_id = ? AND s.status = 'completed'
           AND s.created_at >= ?::date AND s.created_at < (?::date + interval '1 day')
         GROUP BY p.id, p.sku, p.name, c.name ORDER BY gross_profit DESC LIMIT 300"
    );
    $stmt->execute([$businessId, $from, $to]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetchAll(), 'basis' => 'Completed sales only; cost uses the sale-time unit_cost snapshot']);
}

if ($report === 'staff_performance') {
    $stmt = $db->prepare(
        "SELECT u.id AS staff_id, u.name, u.role, COUNT(s.id) AS transaction_count,
                COALESCE(SUM(s.total),0) AS sales_total
         FROM users u LEFT JOIN sales s ON s.cashier_id = u.id AND s.business_id = u.business_id
           AND s.status = 'completed' AND s.created_at >= ?::date
           AND s.created_at < (?::date + interval '1 day')
         WHERE u.business_id = ? AND u.is_active = true AND u.role IN ('cashier','manager','owner')
         GROUP BY u.id ORDER BY sales_total DESC, u.name"
    );
    $stmt->execute([$from, $to, $businessId]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetchAll()]);
}

if ($report === 'technician_performance') {
    $stmt = $db->prepare(
        "SELECT u.id AS staff_id, u.name,
                COUNT(r.id) AS assigned_jobs,
                COUNT(r.id) FILTER (WHERE r.status = 'released') AS released_jobs,
                COUNT(r.id) FILTER (WHERE r.status NOT IN ('released','cancelled')) AS open_jobs
         FROM users u LEFT JOIN repair_jobs r ON r.technician_id = u.id AND r.business_id = u.business_id
           AND r.created_at >= ?::date AND r.created_at < (?::date + interval '1 day')
         WHERE u.business_id = ? AND u.is_active = true AND u.role = 'technician'
         GROUP BY u.id ORDER BY assigned_jobs DESC, u.name"
    );
    $stmt->execute([$from, $to, $businessId]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetchAll()]);
}

if ($report === 'payment_methods') {
    $stmt = $db->prepare(
        "SELECT p.method, COUNT(DISTINCT p.sale_id) AS sale_count, SUM(p.amount) AS amount
         FROM payments p JOIN sales s ON s.id = p.sale_id AND s.business_id = p.business_id
         WHERE p.business_id = ? AND s.status = 'completed'
           AND p.created_at >= ?::date AND p.created_at < (?::date + interval '1 day')
         GROUP BY p.method ORDER BY amount DESC"
    );
    $stmt->execute([$businessId, $from, $to]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetchAll()]);
}

if ($report === 'inventory') {
    $stmt = $db->prepare(
        'SELECT p.id, p.sku, p.name, c.name AS category, c.type AS category_type,
                p.stock_qty, p.reorder_point,
                CASE WHEN p.stock_qty <= 0 THEN \'out_of_stock\' ELSE \'low_stock\' END AS alert
         FROM products p LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
         WHERE p.business_id = ? AND p.stock_qty <= p.reorder_point
         ORDER BY p.stock_qty ASC, p.name LIMIT 500'
    );
    $stmt->execute([$businessId]);
    Response::ok(['report' => $report, 'as_of' => date('Y-m-d'), 'data' => $stmt->fetchAll()]);
}

if ($report === 'repairs') {
    $stmt = $db->prepare(
        "SELECT r.status, COUNT(*) AS job_count,
                COUNT(*) FILTER (WHERE r.promised_on < current_date AND r.status NOT IN ('released','cancelled')) AS overdue_count,
                COUNT(*) FILTER (WHERE r.status = 'ready') AS ready_count
         FROM repair_jobs r WHERE r.business_id = ? AND r.created_at >= ?::date
           AND r.created_at < (?::date + interval '1 day') GROUP BY r.status ORDER BY r.status"
    );
    $stmt->execute([$businessId, $from, $to]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'data' => $stmt->fetchAll()]);
}

if ($report === 'income_statement') {
    $stmt = $db->prepare(
        "SELECT a.code, a.name, a.account_type,
                SUM(l.debit) AS debits, SUM(l.credit) AS credits,
                CASE WHEN a.account_type = 'revenue' THEN SUM(l.credit - l.debit)
                     ELSE SUM(l.debit - l.credit) END AS amount
         FROM accounts a JOIN journal_lines l ON l.account_id = a.id AND l.business_id = a.business_id
         JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
         WHERE a.business_id = ? AND j.status = 'posted' AND a.account_type IN ('revenue','expense')
           AND j.entry_date BETWEEN ?::date AND ?::date
         GROUP BY a.id ORDER BY a.account_type, a.code"
    );
    $stmt->execute([$businessId, $from, $to]);
    $rows = $stmt->fetchAll();
    $revenue = 0.0;
    $expenses = 0.0;
    foreach ($rows as $row) {
        if ($row['account_type'] === 'revenue') {
            $revenue += (float) $row['amount'];
        } else {
            $expenses += (float) $row['amount'];
        }
    }
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'revenue' => $revenue, 'expenses' => $expenses, 'net_income' => $revenue - $expenses, 'data' => $rows, 'basis' => 'Posted journal entries only']);
}

if ($report === 'balance_sheet') {
    $stmt = $db->prepare(
        "SELECT a.code, a.name, a.account_type,
                CASE WHEN a.account_type = 'asset' THEN COALESCE(SUM(l.debit - l.credit), 0)
                     ELSE COALESCE(SUM(l.credit - l.debit), 0) END AS balance
         FROM accounts a LEFT JOIN (
             SELECT l.account_id, l.business_id, l.debit, l.credit
             FROM journal_lines l JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
             WHERE l.business_id = ? AND j.status = 'posted' AND j.entry_date <= ?::date
         ) l ON l.account_id = a.id AND l.business_id = a.business_id
         WHERE a.business_id = ? AND a.account_type IN ('asset','liability','equity')
         GROUP BY a.id ORDER BY a.account_type, a.code"
    );
    $stmt->execute([$businessId, $to, $businessId]);
    $rows = $stmt->fetchAll();
    $netIncomeQuery = $db->prepare(
        "SELECT COALESCE(SUM(CASE WHEN a.account_type = 'revenue' THEN l.credit - l.debit ELSE l.debit - l.credit END), 0)
         FROM accounts a JOIN journal_lines l ON l.account_id = a.id AND l.business_id = a.business_id
         JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
         WHERE a.business_id = ? AND a.account_type IN ('revenue','expense')
           AND j.status = 'posted' AND j.entry_date <= ?::date"
    );
    $netIncomeQuery->execute([$businessId, $to]);
    $netIncome = (float) $netIncomeQuery->fetchColumn();
    $assets = 0.0;
    $liabilities = 0.0;
    $equity = $netIncome;
    foreach ($rows as $row) {
        if ($row['account_type'] === 'asset') $assets += (float) $row['balance'];
        if ($row['account_type'] === 'liability') $liabilities += (float) $row['balance'];
        if ($row['account_type'] === 'equity') $equity += (float) $row['balance'];
    }
    Response::ok([
        'report' => $report, 'as_of' => $to, 'assets' => $assets,
        'liabilities' => $liabilities, 'equity' => $equity, 'net_income_to_date' => $netIncome,
        'balanced' => abs($assets - $liabilities - $equity) < 0.01, 'data' => $rows,
    ]);
}

if ($report === 'ar_aging') {
    $stmt = $db->prepare(
        "SELECT r.id AS repair_id, r.job_no, c.name AS customer_name, r.released_at::date AS invoice_date,
                (?::date - r.released_at::date) AS age_days,
                (r.invoice_total - r.paid_amount) AS outstanding,
                CASE WHEN (?::date - r.released_at::date) <= 30 THEN '0-30'
                     WHEN (?::date - r.released_at::date) <= 60 THEN '31-60'
                     WHEN (?::date - r.released_at::date) <= 90 THEN '61-90' ELSE '90+' END AS age_bucket
         FROM repair_jobs r LEFT JOIN customers c ON c.id = r.customer_id AND c.business_id = r.business_id
         WHERE r.business_id = ? AND r.status = 'released' AND r.released_at::date <= ?::date
           AND r.invoice_total > r.paid_amount ORDER BY r.released_at, r.job_no LIMIT 1000"
    );
    $stmt->execute([$to, $to, $to, $to, $businessId, $to]);
    $rows = $stmt->fetchAll();
    $buckets = ['0-30' => 0.0, '31-60' => 0.0, '61-90' => 0.0, '90+' => 0.0];
    foreach ($rows as $row) $buckets[$row['age_bucket']] += (float) $row['outstanding'];
    Response::ok(['report' => $report, 'as_of' => $to, 'buckets' => $buckets, 'data' => $rows, 'basis' => 'Released repair invoices only; payments recorded in MSMease are subtracted. Supplier payables are not included.']);
}

if ($report === 'tax_summary') {
    $stmt = $db->prepare(
        "SELECT COUNT(*) AS transaction_count, COALESCE(SUM(subtotal - discount),0) AS taxable_sales,
                COALESCE(SUM(tax),0) AS tax_collected
         FROM sales WHERE business_id = ? AND status = 'completed'
           AND created_at >= ?::date AND created_at < (?::date + interval '1 day')"
    );
    $stmt->execute([$businessId, $from, $to]);
    $business = $db->prepare('SELECT vat_registered FROM businesses WHERE id = ?');
    $business->execute([$businessId]);
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'vat_registered' => Auth::boolValue($business->fetchColumn()), 'data' => $stmt->fetch(), 'basis' => 'Recorded sales tax values; summary only, not a tax filing']);
}

if ($report === 'cash_flow') {
    $in = $db->prepare(
        "SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN sales s ON s.id = p.sale_id AND s.business_id = p.business_id
         WHERE p.business_id = ? AND s.status = 'completed' AND p.created_at >= ?::date
           AND p.created_at < (?::date + interval '1 day')"
    );
    $in->execute([$businessId, $from, $to]);
    $repairIn = $db->prepare('SELECT COALESCE(SUM(amount),0) FROM repair_payments WHERE business_id = ? AND created_at >= ?::date AND created_at < (?::date + interval \'1 day\')');
    $repairIn->execute([$businessId, $from, $to]);
    $out = $db->prepare(
        'SELECT COALESCE(SUM(e.amount),0) FROM expenses e
         JOIN accounts a ON a.id = e.payment_account_id AND a.business_id = e.business_id
         WHERE e.business_id = ? AND e.expense_date BETWEEN ?::date AND ?::date AND a.account_type = \'asset\''
    );
    $out->execute([$businessId, $from, $to]);
    $salesIn = (float) $in->fetchColumn();
    $repairCashIn = (float) $repairIn->fetchColumn();
    $cashIn = $salesIn + $repairCashIn;
    $cashOut = (float) $out->fetchColumn();
    Response::ok(['report' => $report, 'from' => $from, 'to' => $to, 'sales_cash_in' => $salesIn, 'repair_cash_in' => $repairCashIn, 'recorded_expense_out' => $cashOut, 'net_recorded_movement' => $cashIn - $cashOut, 'basis' => 'Completed sale payments and recorded repair payments less expenses entered in MSMease; purchases, refunds, and unrecorded transactions are not included']);
}

function reportDate($value)
{
    $date = DateTime::createFromFormat('!Y-m-d', (string) $value);
    if (!$date || $date->format('Y-m-d') !== $value) {
        Response::error('Report dates must use YYYY-MM-DD format');
    }
    return $date->format('Y-m-d');
}
