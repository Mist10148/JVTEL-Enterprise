<?php

require_once __DIR__ . '/../../src/bootstrap.php';
require_once __DIR__ . '/../../src/Audit.php';

Response::allowMethods(['GET', 'POST']);

$method = $_SERVER['REQUEST_METHOD'];
$user = Auth::requireFeature('sales', $method === 'GET' ? 'view' : 'create');
$db = Database::connect();

// Use the signed-in user's business to keep sales data within its business.
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $view = $_GET['view'] ?? 'products';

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
    $payments = $input['payments'] ?? [];
    $discount = $input['discount'] ?? 0;
    $customerId = readCustomerId($db, $businessId, $input['customer_id'] ?? null);

    if (!is_array($items) || count($items) < 1 || count($items) > 100) {
        Response::error('Add at least one item to the sale');
    }

    if (!is_numeric($discount) || (float) $discount < 0) {
        Response::error('Discount must be zero or more');
    }

    $paymentTotal = checkPayments($payments);

    // Roll back the entire sale if stock, payments, accounting, or audit recording fails.
    $db->beginTransaction();

    try {
        // Recalculate from database prices rather than trusting totals sent by the browser.
        $lines = lockSaleLines($db, $businessId, $items);
        $subtotal = array_sum(array_column($lines, 'line'));
        $discount = (float) $discount;

        if ($discount > $subtotal) {
            throw new RuntimeException('Discount cannot exceed the sale subtotal');
        }

        $tax = calculateTax(loadCheckoutSettings($db, $businessId), $subtotal - $discount);
        $total = round($subtotal - $discount + $tax, 2);

        // Allow a small floating-point tolerance while requiring payments to match the total.
        if (abs($paymentTotal - $total) > 0.009) {
            throw new RuntimeException('Payment total must equal the sale total');
        }

        $sale = insertSale($db, $businessId, $user['id'], $customerId, $subtotal, $discount, $tax, $total);
        saveSaleLines($db, $businessId, $user['id'], $sale, $lines, $discount, $subtotal);
        savePayments($db, $businessId, $sale['id'], $payments);
        postSaleJournal($db, $businessId, $user['id'], $sale, $lines, $payments, $subtotal - $discount, $tax);

        Audit::record($db, $businessId, $user['id'], 'sale_completed', 'sales', $sale['id'], null, [
            'receipt_no' => $sale['receipt_no'],
            'total' => $total,
            'items' => count($lines),
        ]);

        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        if ($e instanceof RuntimeException) {
            Response::error($e->getMessage());
        }

        throw $e;
    }

    Response::ok(['id' => $sale['id'], 'receipt_no' => $sale['receipt_no'], 'total' => $total], 201);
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

// Returns the sum of all payment amounts after checking each one.
function checkPayments($payments)
{
    $allowedMethods = ['cash', 'gcash', 'maya', 'card', 'bank'];

    if (!is_array($payments) || count($payments) < 1 || count($payments) > 10) {
        Response::error('Add at least one payment');
    }

    $paymentTotal = 0;

    foreach ($payments as $payment) {
        $method = $payment['method'] ?? '';
        $amount = $payment['amount'] ?? null;

        if (!in_array($method, $allowedMethods, true)) {
            Response::error('Unknown payment method');
        }

        if (!is_numeric($amount) || (float) $amount <= 0) {
            Response::error('Each payment amount must be greater than zero');
        }

        $paymentTotal += (float) $amount;
    }

    return $paymentTotal;
}

function calculateTax($checkout, $taxableAmount)
{
    $enabled = filter_var($checkout['tax_enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);

    if (!$enabled) {
        return 0;
    }

    return round($taxableAmount * (float) ($checkout['tax_rate'] ?? 0) / 100, 2);
}

// FOR UPDATE locks each product row so two cashiers can't sell the last item at the same time.
function lockSaleLines($db, $businessId, $items)
{
    $stmt = $db->prepare(
        'SELECT id, name, stock_qty, selling_price, cost_price
         FROM products WHERE id = ? AND business_id = ? FOR UPDATE'
    );
    $quantities = [];

    foreach ($items as $item) {
        $productId = filter_var($item['product_id'] ?? null, FILTER_VALIDATE_INT);
        $qty = filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT);

        if (!$productId || !$qty || $qty < 1) {
            throw new RuntimeException('Each sale line needs a product and a whole-number quantity of at least 1');
        }

        // The same product on two lines must still fit within its stock.
        $quantities[$productId] = ($quantities[$productId] ?? 0) + $qty;
    }

    $lines = [];

    foreach ($quantities as $productId => $qty) {
        $stmt->execute([$productId, $businessId]);
        $product = $stmt->fetch();

        if (!$product) {
            throw new RuntimeException('A selected product could not be found');
        }

        if ((int) $product['stock_qty'] < $qty) {
            throw new RuntimeException('Not enough stock for ' . $product['name']);
        }

        $lines[] = [
            'product' => $product,
            'qty' => $qty,
            'line' => round((float) $product['selling_price'] * $qty, 2),
        ];
    }

    return $lines;
}

function insertSale($db, $businessId, $cashierId, $customerId, $subtotal, $discount, $tax, $total)
{
    $receiptNo = 'POS-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));

    $stmt = $db->prepare(
        "INSERT INTO sales (business_id, receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')
         RETURNING id, receipt_no"
    );
    $stmt->execute([$businessId, $receiptNo, $customerId, $cashierId, $subtotal, $discount, $tax, $total]);

    return $stmt->fetch();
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

        // The last line takes the rounding remainder so line discounts add up to the sale discount.
        if ($index === $lastIndex) {
            $lineDiscount = round($discount - $allocated, 2);
        } else {
            $lineDiscount = round($discount * $line['line'] / $subtotal, 2);
        }

        $allocated += $lineDiscount;

        // Save both prices at checkout so later price changes do not alter historical sale values.
        $lineStmt->execute([
            $businessId, $sale['id'], $product['id'], $line['qty'],
            $product['selling_price'], $product['cost_price'], $lineDiscount, round($line['line'] - $lineDiscount, 2),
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
        $reference = trim($payment['reference'] ?? '');
        $stmt->execute([$businessId, $saleId, $payment['method'], $payment['amount'], $reference === '' ? null : $reference]);
    }
}

// Auto-posts the sale to the ledger. Accounts come from the finance migration (Czarina's module).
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
            throw new RuntimeException('The seeded accounting chart is required to post a sale. Apply the finance migration and activate its standard accounts.');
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
            number_format($debit, 2, '.', ''), number_format($credit, 2, '.', ''),
        ]);
    };

    // Combine payments mapped to the same account into one debit line.
    $debits = [];

    foreach ($payments as $payment) {
        $code = $payment['method'] === 'cash' ? '1000' : '1010';
        $debits[$code] = ($debits[$code] ?? 0) + (float) $payment['amount'];
    }

    foreach ($debits as $code => $amount) {
        $addLine($code, 'POS receipt ' . $sale['receipt_no'], $amount, 0);
    }

    if ($revenue > 0) {
        $addLine('4000', 'Retail sale ' . $sale['receipt_no'], 0, round($revenue, 2));
    }

    if ($tax > 0) {
        $addLine('2100', 'Tax on sale ' . $sale['receipt_no'], 0, $tax);
    }

    $costTotal = 0;

    foreach ($lines as $line) {
        $costTotal += round((float) $line['product']['cost_price'] * $line['qty'], 2);
    }

    // Move the sold items' cost from inventory to cost of goods sold.
    if ($costTotal > 0) {
        $addLine('5000', 'Cost of goods sold ' . $sale['receipt_no'], $costTotal, 0);
        $addLine('1200', 'Inventory relieved ' . $sale['receipt_no'], 0, $costTotal);
    }
}