<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);

$method = $_SERVER['REQUEST_METHOD'];
$permission = $method === 'GET' ? 'view' : ($method === 'POST' ? 'create' : 'edit');
$user = Auth::requireFeature('inventory', $permission);
$db = Database::connect();

// Use the signed-in user's business so requests cannot choose another business's inventory.
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $view = $_GET['view'] ?? 'products';

    if ($view === 'categories') {
        Response::ok(listCategories($db, $businessId));
    }

    if ($view === 'movements') {
        listMovements($db, $businessId, $user);
    }

    if ($view === 'workspace') {
        Response::ok([
            'categories' => listCategories($db, $businessId),
            'products' => listProducts($db, $businessId, $user, false),
        ]);
    }
    Response::ok(listProducts($db, $businessId, $user, $view === 'low_stock'));
}

// Require CSRF validation before handling any inventory changes.
Auth::checkCsrf();
$input = Response::readJson();

if (($input['action'] ?? '') === 'adjust_stock') {
    adjustStock($db, $businessId, $user, $input);
}

if ($method === 'POST') {
    createProduct($db, $businessId, $user, $input);
}

updateProduct($db, $businessId, $user, $input);

// Cost data must be excluded from responses to cashiers and technicians.
function canSeeCost($user)
{
    return in_array($user['role'], ['owner', 'manager', 'bookkeeper'], true);
}

function listCategories($db, $businessId)
{
    $stmt = $db->prepare(
        "SELECT id, name FROM categories
         WHERE business_id = ? AND type IN ('product', 'part')
         ORDER BY name"
    );
    $stmt->execute([$businessId]);

    return $stmt->fetchAll();
}

function listProducts($db, $businessId, $user, $lowStockOnly)
{
    $term = '%' . trim($_GET['q'] ?? '') . '%';

    // Only fixed SQL fragments are added here; search values remain bound parameters.
    $costColumn = canSeeCost($user) ? 'p.cost_price,' : '';
    // Only gadgets have their stock counted, so untracked products never count as low stock.
    $lowStockFilter = $lowStockOnly ? 'AND p.track_stock AND p.stock_qty <= p.reorder_point' : '';

    // Technicians work with repair parts only (PRD role table).
    if ($user['role'] === 'technician') {
        $lowStockFilter .= " AND c.type = 'part'";
    }

    $stmt = $db->prepare(
        'SELECT p.id, p.sku, p.barcode, p.name, p.brand, p.category_id, c.name AS category_name,
                ' . $costColumn . ' p.selling_price, p.stock_qty, p.reorder_point, p.track_stock,
                (p.track_stock AND p.stock_qty <= p.reorder_point) AS is_low_stock,
                p.variant, p.image_url, p.is_serialized, p.is_published, p.warranty_days
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
         WHERE p.business_id = ? ' . $lowStockFilter . '
           AND (p.name ILIKE ? OR COALESCE(p.sku, \'\') ILIKE ? OR COALESCE(p.barcode, \'\') ILIKE ? OR COALESCE(p.brand, \'\') ILIKE ?)
         ORDER BY p.name
         LIMIT 500'
    );
    $stmt->execute([$businessId, $term, $term, $term, $term]);

    return $stmt->fetchAll();
}

function listMovements($db, $businessId, $user)
{
    $productId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);

    if (!$productId) {
        Response::error('Product ID is required');
    }

    if ($user['role'] === 'technician') {
        $stmt = $db->prepare(
            "SELECT 1 FROM products p JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
             WHERE p.id = ? AND p.business_id = ? AND c.type = 'part'"
        );
        $stmt->execute([$productId, $businessId]);

        if (!$stmt->fetchColumn()) {
            Response::error('Product not found', 404);
        }
    }

    $stmt = $db->prepare(
        'SELECT m.id, m.created_at, m.qty_change, m.reason, m.note, u.name AS user_name
         FROM stock_movements m
         LEFT JOIN users u ON u.id = m.user_id AND u.business_id = m.business_id
         WHERE m.business_id = ? AND m.product_id = ?
         ORDER BY m.created_at DESC, m.id DESC
         LIMIT 100'
    );
    $stmt->execute([$businessId, $productId]);

    Response::ok($stmt->fetchAll());
}

// Share validation so product creation and editing follow the same input rules.
function readProductInput($db, $businessId, $input)
{
    $name = trim($input['name'] ?? '');
    $sku = trim($input['sku'] ?? '');
    $barcode = trim($input['barcode'] ?? '');
    $brand = trim($input['brand'] ?? '');
    $imageUrl = trim($input['image_url'] ?? '');
    $cost = $input['cost_price'] ?? '0';
    $price = $input['selling_price'] ?? '0';
    $qty = filter_var($input['stock_qty'] ?? 0, FILTER_VALIDATE_INT);
    $reorder = filter_var($input['reorder_point'] ?? 0, FILTER_VALIDATE_INT);
    $warrantyDays = filter_var($input['warranty_days'] ?? 0, FILTER_VALIDATE_INT);
    $categoryId = ($input['category_id'] ?? '') === ''
        ? null
        : filter_var($input['category_id'], FILTER_VALIDATE_INT);

    if ($name === '' || strlen($name) > 180) {
        Response::error('Enter a product name up to 180 characters');
    }

    if (strlen($sku) > 80 || strlen($barcode) > 80 || strlen($brand) > 80) {
        Response::error('SKU, barcode and brand must be 80 characters or fewer');
    }

    // Use checkout's money rule so every saved price can also be sold in POS.
    $costCents = moneyToCents($cost);
    $priceCents = moneyToCents($price);

    // ₱999,999,999.99 (in centavos) is the largest price checkout can read.
    $largestCents = 99999999999;
    if ($costCents === null || $priceCents === null || $costCents < 0 || $priceCents < 0
        || $costCents > $largestCents || $priceCents > $largestCents) {
        Response::error('Prices must be zero or more, below 1,000,000,000, with at most two decimal places');
    }

    if ($qty === false || $qty < 0 || $reorder === false || $reorder < 0) {
        Response::error('Stock and reorder point must be whole numbers of zero or more');
    }

    // warranty_days is the period JVTEL itself handles (see the warranty policy).
    if ($warrantyDays === false || $warrantyDays < 0 || $warrantyDays > 3650) {
        Response::error('Warranty must be a whole number of days from 0 to 3650');
    }

    if ($imageUrl !== '' && (strlen($imageUrl) > 500 || !preg_match('#^https?://#i', $imageUrl))) {
        Response::error('Image must be a web address starting with http:// or https://');
    }

    if ($categoryId === false) {
        Response::error('Category not found');
    }

    // A valid category ID must also belong to the current business.
    if ($categoryId !== null) {
        $stmt = $db->prepare('SELECT 1 FROM categories WHERE id = ? AND business_id = ?');
        $stmt->execute([$categoryId, $businessId]);

        if (!$stmt->fetchColumn()) {
            Response::error('Category not found');
        }
    }

    return [
        'name' => $name,
        'sku' => $sku === '' ? null : $sku,
        'barcode' => $barcode === '' ? null : $barcode,
        'brand' => $brand === '' ? null : $brand,
        'image_url' => $imageUrl === '' ? null : $imageUrl,
        'variant' => json_encode(readVariant($input['variant'] ?? [])),
        'cost_price' => centsToMoney($costCents),
        'selling_price' => centsToMoney($priceCents),
        'stock_qty' => $qty,
        'reorder_point' => $reorder,
        'category_id' => $categoryId,
        'is_published' => filter_var($input['is_published'] ?? false, FILTER_VALIDATE_BOOLEAN),
        'track_stock' => filter_var($input['track_stock'] ?? true, FILTER_VALIDATE_BOOLEAN),
        'warranty_days' => $warrantyDays,
    ];
}

function readVariant($variant)
{
    if (!is_array($variant) || count($variant) > 10) {
        Response::error('Variant can have up to 10 labels');
    }

    $clean = [];

    foreach ($variant as $label => $value) {
        $label = trim((string) $label);
        $value = is_scalar($value) ? trim((string) $value) : '';

        if ($label === '' || $value === '') {
            continue;
        }

        if (strlen($label) > 40 || strlen($value) > 60) {
            Response::error('Variant labels and values are too long');
        }

        $clean[$label] = $value;
    }

    // Keep empty variants encoded as a JSON object ({}) rather than an array ([]).
    return (object) $clean;
}

function isDuplicateSku($error)
{
    // PostgreSQL uses 23505 for unique constraint violations.
    return $error instanceof PDOException && $error->getCode() === '23505';
}

function createProduct($db, $businessId, $user, $input)
{
    $product = readProductInput($db, $businessId, $input);

    // Save the product, opening stock movement, and audit record together.
    $db->beginTransaction();

    try {
        $stmt = $db->prepare(
            'INSERT INTO products (business_id, category_id, sku, barcode, name, brand, variant, image_url,
                                   cost_price, selling_price, stock_qty, reorder_point, is_published,
                                   track_stock, warranty_days)
             VALUES (?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, ?, ?, ?, ?)
             RETURNING id, sku, name'
        );
        $stmt->execute([
            $businessId, $product['category_id'], $product['sku'], $product['barcode'], $product['name'],
            $product['brand'], $product['variant'], $product['image_url'],
            canSeeCost($user) ? $product['cost_price'] : 0, $product['selling_price'],
            $product['track_stock'] ? $product['stock_qty'] : 0, $product['reorder_point'],
            Database::bool($product['is_published']), Database::bool($product['track_stock']),
            $product['warranty_days'],
        ]);
        $created = $stmt->fetch();

        if ($product['track_stock'] && $product['stock_qty'] > 0) {
            recordMovement($db, $businessId, $created['id'], $product['stock_qty'], 'Opening stock', $user['id']);
        }

        Audit::record($db, $businessId, $user['id'], 'product_created', 'products', $created['id'], null, $created);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        if (isDuplicateSku($e)) {
            Response::error('Another product already uses this SKU');
        }

        throw $e;
    }

    Response::ok($created, 201);
}

function updateProduct($db, $businessId, $user, $input)
{
    $productId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);

    if (!$productId) {
        Response::error('Product ID is required');
    }

    $db->beginTransaction();

    try {
        $stmt = $db->prepare(
            'SELECT id, sku, barcode, name, brand, variant, image_url, cost_price, selling_price,
                    stock_qty, reorder_point, category_id, is_published, track_stock, warranty_days
             FROM products WHERE id = ? AND business_id = ? FOR UPDATE'
        );
        $stmt->execute([$productId, $businessId]);
        $old = $stmt->fetch();

        if (!$old) {
            $db->rollBack();
            Response::error('Product not found', 404);
        }

        // Fields left out of the request keep their saved values instead of being reset.
        $current = $old;
        $current['variant'] = json_decode($old['variant'] ?? '{}', true) ?: [];
        $current['is_published'] = Auth::boolValue($old['is_published']);
        $current['track_stock'] = Auth::boolValue($old['track_stock']);
        $current['category_id'] = $old['category_id'] ?? '';
        $product = readProductInput($db, $businessId, $input + $current);

        // Preserve the existing cost when the user cannot access cost data.
        $cost = canSeeCost($user) ? $product['cost_price'] : $old['cost_price'];

        // Stock is never written here: a form loaded before a sale would undo that sale.
        // Quantity changes go through the "adjust_stock" action so each one is recorded.
        $stmt = $db->prepare(
            'UPDATE products
             SET category_id = ?, sku = ?, barcode = ?, name = ?, brand = ?, variant = ?::jsonb, image_url = ?,
                 cost_price = ?, selling_price = ?, reorder_point = ?, is_published = ?,
                 track_stock = ?, warranty_days = ?
             WHERE id = ? AND business_id = ?'
        );
        $stmt->execute([
            $product['category_id'], $product['sku'], $product['barcode'], $product['name'], $product['brand'],
            $product['variant'], $product['image_url'], $cost, $product['selling_price'],
            $product['reorder_point'], Database::bool($product['is_published']),
            Database::bool($product['track_stock']), $product['warranty_days'],
            $productId, $businessId,
        ]);

        Audit::record($db, $businessId, $user['id'], 'product_updated', 'products', $productId, $old, [
            'name' => $product['name'],
            'sku' => $product['sku'],
            'barcode' => $product['barcode'],
            'category_id' => $product['category_id'],
            'cost_price' => $cost,
            'selling_price' => $product['selling_price'],
            'reorder_point' => $product['reorder_point'],
            'is_published' => $product['is_published'],
            'track_stock' => $product['track_stock'],
            'warranty_days' => $product['warranty_days'],
        ]);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        if (isDuplicateSku($e)) {
            Response::error('Another product already uses this SKU');
        }

        throw $e;
    }

    Response::ok(['id' => $productId, 'name' => $product['name']]);
}

// Use the caller's transaction so movement records roll back with the stock update.
function recordMovement($db, $businessId, $productId, $qtyChange, $note, $userId)
{
    $stmt = $db->prepare(
        "INSERT INTO stock_movements (business_id, product_id, qty_change, reason, note, user_id)
         VALUES (?, ?, ?, 'adjustment', ?, ?)"
    );
    $stmt->execute([$businessId, $productId, $qtyChange, $note, $userId]);
}

function adjustStock($db, $businessId, $user, $input)
{
    $productId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
    $change = filter_var($input['quantity_change'] ?? null, FILTER_VALIDATE_INT);
    $note = trim($input['note'] ?? '');

    if (!$productId || !$change || $note === '' || strlen($note) > 500) {
        Response::error('Choose a product, enter a non-zero quantity change, and give a short reason');
    }

    // Keep the quantity, movement history, and audit record consistent if any write fails.
    $db->beginTransaction();

    try {
        // Serialize changes to this product so concurrent adjustments use the latest quantity.
        $stmt = $db->prepare('SELECT stock_qty, track_stock FROM products WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$productId, $businessId]);
        $row = $stmt->fetch();

        if (!$row) {
            $db->rollBack();
            Response::error('Product not found', 404);
        }

        if (!Auth::boolValue($row['track_stock'])) {
            $db->rollBack();
            Response::error('Stock is not tracked for this product. Turn on "Track stock" first.');
        }

        $oldQty = $row['stock_qty'];

        $newQty = (int) $oldQty + $change;

        if ($newQty < 0) {
            $db->rollBack();
            Response::error('Stock cannot be reduced below zero');
        }

        $stmt = $db->prepare('UPDATE products SET stock_qty = ? WHERE id = ? AND business_id = ?');
        $stmt->execute([$newQty, $productId, $businessId]);
        recordMovement($db, $businessId, $productId, $change, $note, $user['id']);

        Audit::record($db, $businessId, $user['id'], 'stock_adjusted', 'products', $productId, ['stock_qty' => (int) $oldQty], [
            'stock_qty' => $newQty,
            'reason' => $note,
        ]);
        $db->commit();
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }

        throw $e;
    }

    Response::ok(['id' => $productId, 'stock_qty' => $newQty]);
}