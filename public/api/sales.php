<?php

require_once __DIR__ . '/../../src/bootstrap.php';

// Thrown for problems the cashier can fix. Database errors are never shown to the browser.
class SaleValidationException extends RuntimeException
{
}

const MAX_LINE_QTY = 9999;

Response::allowMethods(['GET', 'POST']);

$method = $_SERVER['REQUEST_METHOD'];
$user = Auth::requireFeature('sales', $method === 'GET' ? 'view' : 'create');
$db = Database::connect();

// Use the signed-in user's business to keep sales data within its business.
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $view = $_GET['view'] ?? 'products';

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
        'SELECT id, sku, name, stock_qty, track_stock, selling_price, is_serialized, warranty_days
         FROM products
         WHERE business_id = ? AND (stock_qty > 0 OR NOT track_stock)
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

    // Roll back the entire sale if stock, payments, or audit recording fails.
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
    // JVTEL accepts cash and GCash. The other methods stay off unless Settings turns them on.
    $defaults = ['cash' => true, 'gcash' => true, 'maya' => false, 'card' => false, 'bank' => false];
    $stmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'payment_methods'");
    $stmt->execute([$businessId]);
    $value = $stmt->fetchColumn();
    $config = $value ? json_decode($value, true) : null;
    $config = is_array($config) ? $config : [];

    return array_values(array_filter(array_keys($defaults), function ($method) use ($config, $defaults) {
        return array_key_exists($method, $config) ? $config[$method] !== false : $defaults[$method];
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
        'SELECT id, name, stock_qty, track_stock, is_serialized, variant, selling_price, cost_price, warranty_days
         FROM products WHERE id = ? AND business_id = ? FOR UPDATE'
    );
    $quantities = [];
    $serialsByProduct = [];
    $usedSerials = [];

    foreach ($items as $item) {
        $productId = is_array($item) ? filter_var($item['product_id'] ?? null, FILTER_VALIDATE_INT) : false;
        $qty = is_array($item) ? filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT) : false;

        if (!$productId || !$qty || $qty < 1) {
            throw new SaleValidationException('Each sale line needs a product and a whole-number quantity of at least 1');
        }

        // Untracked products have no stock limit, so cap the quantity to catch typos
        // and keep it within the database's number range.
        if ($qty > MAX_LINE_QTY) {
            throw new SaleValidationException('A sale line can have at most ' . MAX_LINE_QTY . ' units');
        }

        // The same product on two lines must still fit within its stock (tracked products only).
        $quantities[$productId] = ($quantities[$productId] ?? 0) + $qty;
        $serials = readSaleSerials($item['serial_or_imeis'] ?? [], $qty, $usedSerials);
        foreach ($serials as $serial) {
            $serialsByProduct[$productId][] = $serial;
        }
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

        // Only gadgets have their stock counted; other products can always be sold.
        if (Auth::boolValue($product['track_stock']) && (int) $product['stock_qty'] < $qty) {
            throw new SaleValidationException('Not enough stock for ' . $product['name']);
        }

        $serials = $serialsByProduct[$productId] ?? [];
        if ($serials && !canRecordSaleSerials($product)) {
            throw new SaleValidationException('Device identifiers cannot be saved for ' . $product['name']);
        }

        $lines[] = [
            'product' => $product,
            'qty' => $qty,
            'serial_or_imeis' => $serials,
            'line' => moneyToCents($product['selling_price']) * $qty,
        ];
    }

    return $lines;
}

function canRecordSaleSerials($product)
{
    return (int) $product['warranty_days'] > 0
        && (Auth::boolValue($product['track_stock']) || Auth::boolValue($product['is_serialized']));
}

function readSaleSerials($values, $qty, &$usedSerials)
{
    if (!is_array($values) || !array_is_list($values) || count($values) > $qty) {
        throw new SaleValidationException('Provide at most one device identifier per unit');
    }

    $serials = [];
    foreach ($values as $value) {
        $serial = is_string($value) ? trim($value) : '';
        if ($serial === '' || strlen($serial) > 100 || preg_match('/[[:cntrl:]]/', $serial)) {
            throw new SaleValidationException('Each device identifier must be between 1 and 100 characters');
        }

        $key = mb_strtoupper($serial);
        if (isset($usedSerials[$key])) {
            throw new SaleValidationException('A device identifier can only be used once per sale');
        }

        if (count($usedSerials) >= 100) {
            throw new SaleValidationException('Use up to 100 device identifiers per sale');
        }

        $usedSerials[$key] = true;
        $serials[] = $serial;
    }

    return $serials;
}

function insertSale($db, $businessId, $cashierId, $customerId, $subtotal, $discount, $tax, $total)
{
    $receiptNo = nextReceiptNumber($db, $businessId);

    $stmt = $db->prepare(
        "INSERT INTO sales (business_id, receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')
         RETURNING id, receipt_no, created_at"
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

    $lineDiscounts = splitDiscount($lines, $discount, $subtotal);

    foreach ($lines as $index => $line) {
        $product = $line['product'];
        $lineDiscount = $lineDiscounts[$index];

        // Save both prices at checkout so later price changes do not alter historical sale values.
        $lineStmt->execute([
            $businessId, $sale['id'], $product['id'], $line['qty'],
            $product['selling_price'], $product['cost_price'],
            centsToMoney($lineDiscount), centsToMoney($line['line'] - $lineDiscount),
        ]);

        if (Auth::boolValue($product['track_stock'])) {
            $stockStmt->execute([$line['qty'], $product['id'], $businessId]);
            $moveStmt->execute([
                $businessId, $product['id'], -$line['qty'], $sale['id'], 'Sale ' . $sale['receipt_no'], $userId,
            ]);
        }
    }
}

// Spreads the sale discount across the lines by line value. Rounding leaves a few
// centavos over; they go to the most expensive line, because giving them to any line
// (for example a free item) could push that line's total below zero.
function splitDiscount($lines, $discount, $subtotal)
{
    $lineDiscounts = [];
    $allocated = 0;
    $biggestIndex = null;

    foreach ($lines as $index => $line) {
        $lineDiscounts[$index] = $subtotal === 0 ? 0 : intdiv($discount * $line['line'], $subtotal);
        $allocated += $lineDiscounts[$index];

        if ($biggestIndex === null || $line['line'] > $lines[$biggestIndex]['line']) {
            $biggestIndex = $index;
        }
    }

    // The discount can never exceed the subtotal, so the biggest line can always absorb the remainder.
    if ($biggestIndex !== null) {
        $lineDiscounts[$biggestIndex] += $discount - $allocated;
    }

    return $lineDiscounts;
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

// Keep coverage for units without an identifier so receipt lookup still works.
function saveSaleWarranties($db, $businessId, $sale, $lines)
{
    $stmt = $db->prepare(
        "INSERT INTO warranties (business_id, source_type, source_id, receipt_no, serial_or_imei, coverage, starts_on, ends_on)
         VALUES (?, 'sale', ?, ?, ?, ?, ?::date, ?::date + ?::integer - 1)"
    );
    // ends_on is the last covered day, and lookups treat it as included. So a 7-day
    // warranty bought on the 1st ends on the 7th, not the 8th.
    $saleTime = new DateTimeImmutable($sale['created_at']);
    $saleDate = $saleTime->setTimezone(new DateTimeZone(date_default_timezone_get()))->format('Y-m-d');

    foreach ($lines as $line) {
        $days = min((int) ($line['product']['warranty_days'] ?? 0), 3650);
        if ($days <= 0) {
            continue;
        }

        $identifiers = $line['serial_or_imeis'];
        if (count($identifiers) < $line['qty']) {
            $identifiers[] = null;
        }

        $coverage = warrantyCoverage($line['product'], $days);
        foreach ($identifiers as $identifier) {
            $stmt->execute([
                $businessId, $sale['id'], $sale['receipt_no'], $identifier,
                $coverage, $saleDate, $saleDate, $days,
            ]);
        }
    }
}

// warranty_days is the period JVTEL itself handles. Brand-new gadgets also carry the
// brand's one-year warranty, which customers claim at the brand's service center.
function warrantyCoverage($product, $days)
{
    $variant = json_decode((string) ($product['variant'] ?? ''), true);
    $condition = strtolower(trim((string) (is_array($variant) ? ($variant['condition'] ?? '') : '')));
    $name = $product['name'];

    if ($condition === 'new') {
        return $name . ' — ' . $days . "-day replacement at JVTEL. 1-year manufacturer warranty at the brand's service center.";
    }

    if (in_array($condition, ['pre-owned', 'used', 'refurbished'], true)) {
        return $name . ' — ' . $days . '-day JVTEL warranty (pre-owned).';
    }

    return $name . ' — ' . $days . '-day warranty';
}

