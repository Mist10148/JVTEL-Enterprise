<?php

require_once __DIR__ . '/../../src/bootstrap.php';

// Thrown for problems the cashier can fix. Database errors are never shown to the browser.
class SaleValidationException extends RuntimeException
{
}

Response::allowMethods(['GET', 'POST']);

$method = $_SERVER['REQUEST_METHOD'];
$user = Auth::requireFeature('sales', $method === 'GET' ? 'view' : 'create');
$db = Database::connect();

// Use the signed-in user's business to keep sales data within its business.
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $view = $_GET['view'] ?? 'products';

    if ($view === 'cash_summary') {
        showCashSummary($db, $businessId, $user);
    }

    if ($view === 'history') {
        listSales($db, $businessId);
    }

    if ($view === 'receipt') {
        showReceipt($db, $businessId);
    }

    listPosProducts($db, $businessId);
}

// Validate CSRF before allowing a signed-in user to record a sale.
Auth::checkCsrf();
createSale($db, $businessId, $user);

function showCashSummary($db, $businessId, $user)
{
    if (!in_array($user['role'], ['owner', 'manager'], true)) {
        Response::error('Only owners and managers can view the cash summary', 403);
    }

    $date = $_GET['date'] ?? date('Y-m-d');
    if (!is_string($date) || !isValidDate($date)) {
        Response::error('Choose a valid business date');
    }

    // Use local midnight boundaries so a UTC database session cannot shift the business day.
    $start = new DateTimeImmutable($date);
    $end = $start->modify('+1 day');
    $stmt = $db->prepare(
        "SELECT COUNT(*) AS sale_count, COALESCE(SUM(s.total), 0) AS sales_total,
                COALESCE(SUM((
                    SELECT SUM(p.amount) FROM payments p
                    WHERE p.sale_id = s.id AND p.business_id = s.business_id AND p.method = 'cash'
                )), 0) AS expected_cash
         FROM sales s
         WHERE s.business_id = ? AND s.status = 'completed'
           AND s.created_at >= ?::timestamptz AND s.created_at < ?::timestamptz"
    );
    $stmt->execute([$businessId, $start->format(DATE_ATOM), $end->format(DATE_ATOM)]);
    Response::ok(['date' => $date] + $stmt->fetch());
}

function loadCheckoutSettings($db, $businessId)
{
    $stmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'checkout'");
    $stmt->execute([$businessId]);
    $value = $stmt->fetchColumn();

    // Do not apply tax unless checkout settings explicitly enable it.
    if (!$value) {
        return ['tax_rate' => 0, 'tax_enabled' => false];
    }

    return json_decode($value, true);
}

// Cost price is never selected here because cashiers use this list.
function listPosProducts($db, $businessId)
{
    $term = '%' . trim($_GET['q'] ?? '') . '%';

    $stmt = $db->prepare(
        'SELECT id, sku, name, stock_qty, selling_price
         FROM products
         WHERE business_id = ? AND stock_qty > 0
           AND (name ILIKE ? OR COALESCE(sku, \'\') ILIKE ? OR COALESCE(barcode, \'\') ILIKE ?)
         ORDER BY name
         LIMIT 300'
    );
    $stmt->execute([$businessId, $term, $term, $term]);

    Response::ok([
        'products' => $stmt->fetchAll(),
        'checkout' => loadCheckoutSettings($db, $businessId),
        'payment_methods' => enabledPaymentMethods($db, $businessId),
    ]);
}

function listSales($db, $businessId)
{
    $from = $_GET['from'] ?? date('Y-m-d', strtotime('-30 days'));
    $to = $_GET['to'] ?? date('Y-m-d');
    $search = trim($_GET['q'] ?? '');
    $status = $_GET['status'] ?? '';
    $allowedStatuses = ['completed', 'voided', 'refunded', 'partially_refunded'];

    if (!isValidDate($from) || !isValidDate($to) || $from > $to) {
        Response::error('Choose a valid date range');
    }

    if ($status !== '' && !in_array($status, $allowedStatuses, true)) {
        Response::error('Unknown sale status');
    }

    // Separate subqueries prevent item and payment totals from multiplying through joins.
    // The exclusive next-day boundary includes every transaction on the selected end date.
    $sql = 'SELECT s.id, s.receipt_no, s.created_at, s.total, s.status, u.name AS cashier_name,
                   (SELECT COALESCE(SUM(si.qty), 0) FROM sale_items si WHERE si.sale_id = s.id) AS item_count,
                   (SELECT string_agg(DISTINCT p.method::text, \', \') FROM payments p WHERE p.sale_id = s.id) AS payment_methods
            FROM sales s
            LEFT JOIN users u ON u.id = s.cashier_id AND u.business_id = s.business_id
            WHERE s.business_id = ?
              AND s.created_at >= ?::date
              AND s.created_at < (?::date + interval \'1 day\')';
    $values = [$businessId, $from, $to];

    if ($status !== '') {
        $sql .= ' AND s.status = ?::sale_status';
        $values[] = $status;
    }

    if ($search !== '') {
        $sql .= ' AND (s.receipt_no ILIKE ? OR u.name ILIKE ?)';
        $values[] = '%' . $search . '%';
        $values[] = '%' . $search . '%';
    }

    $stmt = $db->prepare($sql . ' ORDER BY s.created_at DESC LIMIT 300');
    $stmt->execute($values);

    Response::ok(['sales' => $stmt->fetchAll()]);
}

function isValidDate($value)
{
    $date = DateTime::createFromFormat('Y-m-d', $value);

    // Comparing the result rejects invalid dates that PHP would otherwise normalize.
    return $date !== false && $date->format('Y-m-d') === $value;
}

// The receipt shows selling prices only, never cost.
function showReceipt($db, $businessId)
{
    $saleId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);

    if (!$saleId) {
        Response::error('Receipt ID is required');
    }

    $stmt = $db->prepare(
        'SELECT s.id, s.receipt_no, s.created_at, s.subtotal, s.discount, s.tax, s.total, s.status,
                u.name AS cashier_name, c.name AS customer_name
         FROM sales s
         LEFT JOIN users u ON u.id = s.cashier_id AND u.business_id = s.business_id
         LEFT JOIN customers c ON c.id = s.customer_id AND c.business_id = s.business_id
         WHERE s.id = ? AND s.business_id = ?'
    );
    $stmt->execute([$saleId, $businessId]);
    $sale = $stmt->fetch();

    if (!$sale) {
        Response::error('Receipt not found', 404);
    }

    $stmt = $db->prepare('SELECT name, address, phone FROM businesses WHERE id = ?');
    $stmt->execute([$businessId]);
    $business = $stmt->fetch();

    // Use the prices stored on the sale so later price changes do not alter the receipt.
    $stmt = $db->prepare(
        'SELECT p.name, si.qty, si.unit_price, si.discount, si.line_total
         FROM sale_items si
         JOIN products p ON p.id = si.product_id AND p.business_id = si.business_id
         WHERE si.sale_id = ? AND si.business_id = ?
         ORDER BY si.id'
    );
    $stmt->execute([$saleId, $businessId]);
    $items = $stmt->fetchAll();

    $stmt = $db->prepare(
        'SELECT method, amount, reference FROM payments
         WHERE sale_id = ? AND business_id = ? ORDER BY id'
    );
    $stmt->execute([$saleId, $businessId]);
    $payments = $stmt->fetchAll();

    Response::ok([
        'business' => $business,
        'sale' => $sale,
        'items' => $items,
        'payments' => $payments,
    ]);
}

function createSale($db, $businessId, $user)
{
    $input = Response::readJson();
    $items = $input['items'] ?? [];
    $customerId = readCustomerId($db, $businessId, $input['customer_id'] ?? null);

    if (!is_array($items) || count($items) < 1 || count($items) > 100) {
        Response::error('Add at least one item to the sale');
    }

    $discount = moneyToCents($input['discount'] ?? 0);

    if ($discount === null || $discount < 0) {
        Response::error('Discount must be zero or more, with at most two decimal places');
    }

    $payments = checkPayments($db, $businessId, $input['payments'] ?? []);
    $paymentTotal = array_sum(array_column($payments, 'cents'));

    // Roll back the entire sale if stock, payments, accounting, or audit recording fails.
    $db->beginTransaction();

    try {
        // Recalculate from database prices rather than trusting totals sent by the browser.
        // All money below is in centavos so rounding matches the POS screen exactly.
        $lines = lockSaleLines($db, $businessId, $items);
        $subtotal = array_sum(array_column($lines, 'line'));

        if ($discount > $subtotal) {
            throw new SaleValidationException('Discount cannot exceed the sale subtotal');
        }

        $tax = calculateTax(loadCheckoutSettings($db, $businessId), $subtotal - $discount);
        $total = $subtotal - $discount + $tax;

        if ($paymentTotal !== $total) {
            throw new SaleValidationException('Payment total must equal the sale total');
        }

        $sale = insertSale($db, $businessId, $user['id'], $customerId, $subtotal, $discount, $tax, $total);
        saveSaleLines($db, $businessId, $user['id'], $sale, $lines, $discount, $subtotal);
        savePayments($db, $businessId, $sale['id'], $payments);
        saveSaleWarranties($db, $businessId, $sale, $lines);
        postSaleJournal($db, $businessId, $user['id'], $sale, $lines, $payments, $subtotal - $discount, $tax);

        Audit::record($db, $businessId, $user['id'], 'sale_completed', 'sales', $sale['id'], null, [
            'receipt_no' => $sale['receipt_no'],
            'total' => centsToMoney($total),
            'items' => count($lines),
        ]);

        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        if ($e instanceof SaleValidationException) {
            Response::error($e->getMessage());
        }

        throw $e;
    }

    Response::ok(['id' => $sale['id'], 'receipt_no' => $sale['receipt_no'], 'total' => centsToMoney($total)], 201);
}

// Converts a peso amount to whole centavos. Returns null for anything that is not
// a number with at most two decimal places, so 50.004 can never slip through.
function moneyToCents($value)
{
    if (is_int($value)) {
        return $value * 100;
    }

    if (is_float($value)) {
        $value = (string) $value;
    }

    if (!is_string($value) || !preg_match('/^-?\d{1,9}(\.\d{1,2})?$/', trim($value))) {
        return null;
    }

    $parts = explode('.', trim($value)) + [1 => '0'];
    $sign = str_starts_with($parts[0], '-') ? -1 : 1;
    $whole = abs((int) $parts[0]);
    $fraction = (int) str_pad($parts[1], 2, '0');

    return $sign * ($whole * 100 + $fraction);
}

function centsToMoney($cents)
{
    return number_format($cents / 100, 2, '.', '');
}

function readCustomerId($db, $businessId, $customerId)
{
    // Walk-in sales do not require a customer record.
    if ($customerId === null || $customerId === '') {
        return null;
    }

    $customerId = filter_var($customerId, FILTER_VALIDATE_INT);

    if (!$customerId) {
        Response::error('Customer not found');
    }

    // Prevent a sale from being linked to another business's customer.
    $stmt = $db->prepare('SELECT 1 FROM customers WHERE id = ? AND business_id = ?');
    $stmt->execute([$customerId, $businessId]);

    if (!$stmt->fetchColumn()) {
        Response::error('Customer not found');
    }

    return $customerId;
}

// Checks every payment and returns them with their amount in centavos.
function checkPayments($db, $businessId, $payments)
{
    $allowedMethods = enabledPaymentMethods($db, $businessId);

    if (!is_array($payments) || count($payments) < 1 || count($payments) > 10) {
        Response::error('Add at least one payment');
    }

    $clean = [];

    foreach ($payments as $payment) {
        $method = is_array($payment) ? ($payment['method'] ?? '') : '';
        $cents = is_array($payment) ? moneyToCents($payment['amount'] ?? null) : null;
        $reference = is_array($payment) ? trim((string) ($payment['reference'] ?? '')) : '';

        if (!in_array($method, $allowedMethods, true)) {
            Response::error('That payment method is not accepted');
        }

        if ($cents === null || $cents <= 0) {
            Response::error('Each payment amount must be greater than zero, with at most two decimal places');
        }

        if (strlen($reference) > 120) {
            Response::error('Payment reference is too long');
        }

        $clean[] = ['method' => $method, 'cents' => $cents, 'reference' => $reference];
    }

    return $clean;
}

// Payment methods switched off in Settings cannot be used at checkout.
function enabledPaymentMethods($db, $businessId)
{
    $allMethods = ['cash', 'gcash', 'maya', 'card', 'bank'];
    $stmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'payment_methods'");
    $stmt->execute([$businessId]);
    $value = $stmt->fetchColumn();
    $config = $value ? json_decode($value, true) : null;

    if (!is_array($config)) {
        return $allMethods;
    }

    return array_values(array_filter($allMethods, function ($method) use ($config) {
        return !array_key_exists($method, $config) || $config[$method] !== false;
    }));
}

// Returns tax in centavos using the same rounding as the POS screen.
function calculateTax($checkout, $taxableCents)
{
    $enabled = filter_var($checkout['tax_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);

    if (!$enabled) {
        return 0;
    }

    return (int) round($taxableCents * (float) ($checkout['tax_rate'] ?? 0) / 100);
}

// FOR UPDATE locks each product row so two cashiers can't sell the last item at the same time.
function lockSaleLines($db, $businessId, $items)
{
    $stmt = $db->prepare(
        'SELECT id, name, stock_qty, selling_price, cost_price, warranty_days
         FROM products WHERE id = ? AND business_id = ? FOR UPDATE'
    );
    $quantities = [];

    foreach ($items as $item) {
        $productId = is_array($item) ? filter_var($item['product_id'] ?? null, FILTER_VALIDATE_INT) : false;
        $qty = is_array($item) ? filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT) : false;

        if (!$productId || !$qty || $qty < 1) {
            throw new SaleValidationException('Each sale line needs a product and a whole-number quantity of at least 1');
        }

        // The same product on two lines must still fit within its stock.
        $quantities[$productId] = ($quantities[$productId] ?? 0) + $qty;
    }

    // Lock rows in ID order so two checkouts with the same products cannot deadlock.
    ksort($quantities);
    $lines = [];

    foreach ($quantities as $productId => $qty) {
        $stmt->execute([$productId, $businessId]);
        $product = $stmt->fetch();

        if (!$product) {
            throw new SaleValidationException('A selected product could not be found');
        }

        if ((int) $product['stock_qty'] < $qty) {
            throw new SaleValidationException('Not enough stock for ' . $product['name']);
        }

        $lines[] = [
            'product' => $product,
            'qty' => $qty,
            'line' => moneyToCents($product['selling_price']) * $qty,
        ];
    }

    return $lines;
}

function insertSale($db, $businessId, $cashierId, $customerId, $subtotal, $discount, $tax, $total)
{
    $receiptNo = nextReceiptNumber($db, $businessId);

    $stmt = $db->prepare(
        "INSERT INTO sales (business_id, receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')
         RETURNING id, receipt_no"
    );
    $stmt->execute([
        $businessId, $receiptNo, $customerId, $cashierId,
        centsToMoney($subtotal), centsToMoney($discount), centsToMoney($tax), centsToMoney($total),
    ]);

    return $stmt->fetch();
}

// Uses the receipt prefix and counter from Settings (e.g. OR-000001). The counter row is
// updated inside the sale transaction, so a number is only used up if the sale commits.
function nextReceiptNumber($db, $businessId)
{
    $stmt = $db->prepare(
        "UPDATE settings
         SET value = jsonb_set(value, '{next_number}', to_jsonb(COALESCE((value->>'next_number')::int, 1) + 1)),
             updated_at = now()
         WHERE business_id = ? AND key = 'receipt'
         RETURNING value->>'prefix' AS prefix, (value->>'next_number')::int - 1 AS number"
    );
    $stmt->execute([$businessId]);
    $row = $stmt->fetch();

    if (!$row || $row['number'] === null) {
        return 'POS-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    }

    $prefix = preg_replace('/[^A-Za-z0-9-]/', '', (string) $row['prefix']);

    return ($prefix === '' ? 'OR-' : $prefix) . str_pad((string) $row['number'], 6, '0', STR_PAD_LEFT);
}

// Writes each sale line, lowers stock, and records the stock movement.
function saveSaleLines($db, $businessId, $userId, $sale, $lines, $discount, $subtotal)
{
    $lineStmt = $db->prepare(
        'INSERT INTO sale_items (business_id, sale_id, product_id, qty, unit_price, unit_cost, discount, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stockStmt = $db->prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? AND business_id = ?');
    $moveStmt = $db->prepare(
        "INSERT INTO stock_movements (business_id, product_id, qty_change, reason, reference_id, note, user_id)
         VALUES (?, ?, ?, 'sale', ?, ?, ?)"
    );

    $allocated = 0;
    $lastIndex = array_key_last($lines);

    foreach ($lines as $index => $line) {
        $product = $line['product'];

        // Spread the discount by line value; the last line takes the remainder so the
        // line discounts always add up exactly. A zero subtotal cannot divide by zero.
        if ($index === $lastIndex || $subtotal === 0) {
            $lineDiscount = $index === $lastIndex ? $discount - $allocated : 0;
        } else {
            $lineDiscount = intdiv($discount * $line['line'], $subtotal);
        }

        $allocated += $lineDiscount;

        // Save both prices at checkout so later price changes do not alter historical sale values.
        $lineStmt->execute([
            $businessId, $sale['id'], $product['id'], $line['qty'],
            $product['selling_price'], $product['cost_price'],
            centsToMoney($lineDiscount), centsToMoney($line['line'] - $lineDiscount),
        ]);
        $stockStmt->execute([$line['qty'], $product['id'], $businessId]);
        $moveStmt->execute([
            $businessId, $product['id'], -$line['qty'], $sale['id'], 'Sale ' . $sale['receipt_no'], $userId,
        ]);
    }
}

function savePayments($db, $businessId, $saleId, $payments)
{
    $stmt = $db->prepare('INSERT INTO payments (business_id, sale_id, method, amount, reference) VALUES (?, ?, ?, ?, ?)');

    foreach ($payments as $payment) {
        $reference = $payment['reference'];
        $stmt->execute([
            $businessId, $saleId, $payment['method'], centsToMoney($payment['cents']),
            $reference === '' ? null : $reference,
        ]);
    }
}

// Products sold with warranty days get a warranty record the customer can look up
// by receipt number on the public Warranty page.
function saveSaleWarranties($db, $businessId, $sale, $lines)
{
    $stmt = $db->prepare(
        "INSERT INTO warranties (business_id, source_type, source_id, receipt_no, coverage, starts_on, ends_on)
         VALUES (?, 'sale', ?, ?, ?, current_date, current_date + ?::integer)"
    );

    foreach ($lines as $line) {
        $days = min((int) ($line['product']['warranty_days'] ?? 0), 3650);

        if ($days > 0) {
            $stmt->execute([
                $businessId, $sale['id'], $sale['receipt_no'],
                $line['product']['name'] . ' — ' . $days . '-day warranty', $days,
            ]);
        }
    }
}

// Auto-posts the sale to the ledger. Amounts are in centavos.
function postSaleJournal($db, $businessId, $userId, $sale, $lines, $payments, $revenue, $tax)
{
    $codes = ['1000', '1010', '1200', '4000', '2100', '5000'];
    $stmt = $db->prepare(
        "SELECT id, code FROM accounts
         WHERE business_id = ? AND is_active = true AND code IN ('1000', '1010', '1200', '4000', '2100', '5000')"
    );
    $stmt->execute([$businessId]);

    $accountIds = [];

    foreach ($stmt->fetchAll() as $account) {
        $accountIds[$account['code']] = (int) $account['id'];
    }

    // Stop checkout if required accounts are missing so the sale cannot lack its ledger entry.
    foreach ($codes as $code) {
        if (!isset($accountIds[$code])) {
            throw new SaleValidationException('The standard accounting chart is required to post a sale. Ask the owner to apply the finance migration.');
        }
    }

    $entryNo = 'JRN-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    $stmt = $db->prepare(
        "INSERT INTO journal_entries (business_id, entry_no, entry_date, memo, source_type, source_id, created_by)
         VALUES (?, ?, current_date, ?, 'sale', ?, ?) RETURNING id"
    );
    $stmt->execute([$businessId, $entryNo, 'Point-of-sale receipt ' . $sale['receipt_no'], $sale['id'], $userId]);
    $journalId = $stmt->fetchColumn();

    $lineStmt = $db->prepare(
        'INSERT INTO journal_lines (business_id, journal_id, account_id, description, debit, credit)
         VALUES (?, ?, ?, ?, ?, ?)'
    );

    $addLine = function ($code, $description, $debit, $credit) use ($lineStmt, $businessId, $journalId, $accountIds) {
        $lineStmt->execute([
            $businessId, $journalId, $accountIds[$code], $description,
            centsToMoney($debit), centsToMoney($credit),
        ]);
    };

    // Combine payments mapped to the same account into one debit line.
    $debits = [];

    foreach ($payments as $payment) {
        $code = $payment['method'] === 'cash' ? '1000' : '1010';
        $debits[$code] = ($debits[$code] ?? 0) + $payment['cents'];
    }

    foreach ($debits as $code => $amount) {
        $addLine($code, 'POS receipt ' . $sale['receipt_no'], $amount, 0);
    }

    if ($revenue > 0) {
        $addLine('4000', 'Retail sale ' . $sale['receipt_no'], 0, $revenue);
    }

    if ($tax > 0) {
        $addLine('2100', 'Tax on sale ' . $sale['receipt_no'], 0, $tax);
    }

    $costTotal = 0;

    foreach ($lines as $line) {
        $costTotal += (moneyToCents($line['product']['cost_price']) ?? 0) * $line['qty'];
    }

    // Move the sold items' cost from inventory to cost of goods sold.
    if ($costTotal > 0) {
        $addLine('5000', 'Cost of goods sold ' . $sale['receipt_no'], $costTotal, 0);
        $addLine('1200', 'Inventory relieved ' . $sale['receipt_no'], 0, $costTotal);
    }
}
