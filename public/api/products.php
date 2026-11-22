<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);

$db = Database::connect();

// Public visitors use the configured business because they have no staff session.
$businessId = businessId();

if (($_GET['view'] ?? '') === 'catalog') {
    listCatalog($db, $businessId);
}

if (($_GET['view'] ?? '') === 'filters') {
    listFilterChoices($db, $businessId);
}

if (($_GET['view'] ?? '') === 'featured') {
    listProducts($db, $businessId, featuredNames($_GET['names'] ?? []));
}

listProducts($db, $businessId);

function featuredNames($names)
{
    if (!is_array($names) || !$names || count($names) > 12) {
        Response::error('Provide up to 12 featured product names');
    }

    $cleanNames = [];
    foreach ($names as $name) {
        if (!is_string($name) || trim($name) === '' || mb_strlen($name) > 120) {
            Response::error('Invalid featured product name');
        }
        $cleanNames[] = mb_strtolower(trim($name));
    }

    return array_values(array_unique($cleanNames));
}

// Opt-in catalog response; legacy product clients retain their existing array shape.
function listCatalog($db, $businessId)
{
    $sorts = ['newest' => 'p.created_at DESC, p.id DESC', 'name' => 'p.name ASC, p.id ASC', 'price_asc' => 'p.selling_price ASC, p.id ASC', 'price_desc' => 'p.selling_price DESC, p.id DESC'];
    $sort = $_GET['sort'] ?? 'newest';
    if (!is_string($sort) || !isset($sorts[$sort])) Response::error('Unknown sort order');
    $page = filter_var($_GET['page'] ?? 1, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 1000000]]);
    if ($page === false) Response::error('Invalid page');
    $filters = [];
    foreach (['brand', 'category', 'condition'] as $key) {
        $value = $_GET[$key] ?? [];
        if (!is_array($value) || count($value) > 100) Response::error('Invalid filters');
        foreach ($value as $item) if (!is_string($item) || $item === '' || strlen($item) > 120) Response::error('Invalid filters');
        $filters[$key] = array_values(array_unique($value));
    }
    foreach ($filters['category'] as $id) if (!ctype_digit($id) || (int) $id < 1) Response::error('Invalid category');
    foreach ($filters['condition'] as $value) if (!in_array($value, ['New', 'Pre-owned'], true)) Response::error('Invalid condition');
    $min = $_GET['min_price'] ?? '';
    $max = $_GET['max_price'] ?? '';
    foreach ([$min, $max] as $amount) if ($amount !== '' && (!is_scalar($amount) || !is_numeric($amount) || !is_finite((float) $amount) || (float) $amount < 0)) Response::error('Invalid price range');
    if ($min !== '' && $max !== '' && (float) $min > (float) $max) Response::error('Invalid price range');
    $search = $_GET['q'] ?? '';
    if (!is_string($search) || mb_strlen($search) > 80) Response::error('Invalid search');
    $inStock = $_GET['in_stock'] ?? '';
    if (!in_array($inStock, ['', '1'], true)) Response::error('Invalid availability');
    $availability = $_GET['availability'] ?? '';
    if (!in_array($availability, ['', 'in_stock', 'out_of_stock', 'in_store'], true)) {
        Response::error('Invalid availability');
    }

    $where = ' WHERE p.business_id = ? AND p.is_published = true';
    $params = [$businessId];
    if (trim($search) !== '') {
        $where .= " AND CONCAT_WS(' ', p.brand, p.name, p.description, p.variant::text) ILIKE ?";
        $params[] = '%' . trim($search) . '%';
    }
    foreach (['brand' => 'p.brand', 'category' => 'p.category_id', 'condition' => "p.variant->>'condition'"] as $key => $column) {
        if ($filters[$key]) { $where .= ' AND ' . $column . ' IN (' . implode(',', array_fill(0, count($filters[$key]), '?')) . ')'; array_push($params, ...$filters[$key]); }
    }
    if ($min !== '') { $where .= ' AND p.selling_price >= ?'; $params[] = $min; }
    if ($max !== '') { $where .= ' AND p.selling_price <= ?'; $params[] = $max; }
    if ($inStock === '1') {
        $where .= ' AND (NOT p.track_stock OR p.stock_qty > 0)';
    }

    $availabilityConditions = [
        'in_stock' => ' AND p.track_stock AND p.stock_qty > 0',
        'out_of_stock' => ' AND p.track_stock AND p.stock_qty <= 0',
        'in_store' => ' AND NOT p.track_stock',
    ];
    $where .= $availabilityConditions[$availability] ?? '';
    $from = ' FROM products p LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id';
    $count = $db->prepare('SELECT COUNT(*)' . $from . $where); $count->execute($params); $total = (int) $count->fetchColumn();
    $pageSize = 9;
    $page = min($page, max(1, (int) ceil($total / $pageSize)));
    $sql = 'SELECT p.id, p.name, p.brand, p.variant, p.image_url, p.selling_price, c.name AS category_name, p.track_stock, (NOT p.track_stock OR p.stock_qty > 0) AS in_stock' . $from . $where . ' ORDER BY ' . $sorts[$sort] . ' LIMIT 9 OFFSET ' . (($page - 1) * $pageSize);
    $stmt = $db->prepare($sql); $stmt->execute($params); $products = $stmt->fetchAll();
    $products = formatPublicProducts($products);
    Response::ok(['items' => $products, 'total' => $total, 'page' => $page, 'page_size' => $pageSize]);
}

// Public endpoint: only published products, and never cost price or exact stock quantity.
function listProducts($db, $businessId, $names = [])
{
    $search = $_GET['q'] ?? '';
    $brand = $_GET['brand'] ?? '';
    if (!is_string($search) || !is_string($brand)) {
        Response::error('Search and brand filters must be text');
    }

    $term = '%' . trim($search) . '%';
    $brand = trim($brand);
    $availability = $_GET['availability'] ?? '';
    $minPrice = $_GET['min_price'] ?? '';
    $maxPrice = $_GET['max_price'] ?? '';
    $categoryId = $_GET['category_id'] ?? '';

    if (($minPrice !== '' && !is_numeric($minPrice)) || ($maxPrice !== '' && !is_numeric($maxPrice))) {
        Response::error('Price filters must be numbers');
    }

    if (($minPrice !== '' && (!is_finite((float) $minPrice) || (float) $minPrice < 0))
        || ($maxPrice !== '' && (!is_finite((float) $maxPrice) || (float) $maxPrice < 0))
        || ($minPrice !== '' && $maxPrice !== '' && (float) $minPrice > (float) $maxPrice)) {
        Response::error('Enter a nonnegative price range with the minimum at or below the maximum');
    }

    if ($categoryId !== '' && !filter_var($categoryId, FILTER_VALIDATE_INT)) {
        Response::error('Unknown category');
    }

    if (!in_array($availability, ['', 'in_stock', 'out_of_stock'], true)) {
        Response::error('Unknown availability filter');
    }

    // Return availability as a boolean so visitors cannot see internal stock quantities.
    // Only gadgets have their stock counted; other products show as available in store.
    $sql = 'SELECT p.id, p.name, p.brand, p.variant, p.image_url, p.selling_price,
                   c.name AS category_name, p.track_stock, (NOT p.track_stock OR p.stock_qty > 0) AS in_stock
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
            WHERE p.business_id = ? AND p.is_published = true
              AND (p.name ILIKE ? OR COALESCE(p.brand, \'\') ILIKE ? OR COALESCE(p.description, \'\') ILIKE ?)';
    $values = [$businessId, $term, $term, $term];

    if ($names) {
        $placeholders = implode(', ', array_fill(0, count($names), '?'));
        $sql .= ' AND lower(trim(p.name)) IN (' . $placeholders . ')';
        array_push($values, ...$names);
    }

    // Add only active filters, keeping user values separate from the SQL.
    if ($brand !== '') {
        $sql .= ' AND p.brand = ?';
        $values[] = $brand;
    }

    if ($categoryId !== '') {
        $sql .= ' AND p.category_id = ?';
        $values[] = (int) $categoryId;
    }

    if ($minPrice !== '') {
        $sql .= ' AND p.selling_price >= ?';
        $values[] = $minPrice;
    }

    if ($maxPrice !== '') {
        $sql .= ' AND p.selling_price <= ?';
        $values[] = $maxPrice;
    }

    if ($availability === 'in_stock') {
        $sql .= ' AND (NOT p.track_stock OR p.stock_qty > 0)';
    }

    if ($availability === 'out_of_stock') {
        $sql .= ' AND p.track_stock AND p.stock_qty <= 0';
    }

    $stmt = $db->prepare($sql . ' ORDER BY p.name LIMIT 200');
    $stmt->execute($values);
    $products = $stmt->fetchAll();

    Response::ok(formatPublicProducts($products));
}

function formatPublicProducts($products)
{
    foreach ($products as $index => $product) {
        $inStock = in_array($product['in_stock'], [true, 1, '1', 't', 'true'], true);
        $tracked = in_array($product['track_stock'], [true, 1, '1', 't', 'true'], true);
        $products[$index]['variant'] = json_decode($product['variant'], true) ?: new stdClass();
        $products[$index]['in_stock'] = $inStock;
        $products[$index]['availability'] = $tracked ? ($inStock ? 'in_stock' : 'out_of_stock') : 'in_store';
        unset($products[$index]['track_stock']);
    }

    return $products;
}

function listFilterChoices($db, $businessId)
{
    // Offer only brands and categories represented by published products.
    $stmt = $db->prepare(
        "SELECT DISTINCT brand FROM products
         WHERE business_id = ? AND is_published = true AND brand IS NOT NULL AND brand <> ''
         ORDER BY brand"
    );
    $stmt->execute([$businessId]);
    $brands = $stmt->fetchAll(PDO::FETCH_COLUMN);

    $stmt = $db->prepare(
        'SELECT DISTINCT c.id, c.name
         FROM categories c
         JOIN products p ON p.category_id = c.id AND p.business_id = c.business_id
         WHERE c.business_id = ? AND p.is_published = true
         ORDER BY c.name'
    );
    $stmt->execute([$businessId]);

    Response::ok(['brands' => $brands, 'categories' => $stmt->fetchAll()]);
}