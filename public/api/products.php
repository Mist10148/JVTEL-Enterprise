<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);

$db = Database::connect();

// Public visitors use the configured business because they have no staff session.
$businessId = businessId();

if (($_GET['view'] ?? '') === 'filters') {
    listFilterChoices($db, $businessId);
}

listProducts($db, $businessId);

// Public endpoint: only published products, and never cost price or exact stock quantity.
function listProducts($db, $businessId)
{
    $term = '%' . trim($_GET['q'] ?? '') . '%';
    $brand = trim($_GET['brand'] ?? '');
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
                   c.name AS category_name, (NOT p.track_stock OR p.stock_qty > 0) AS in_stock
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
            WHERE p.business_id = ? AND p.is_published = true
              AND (p.name ILIKE ? OR COALESCE(p.brand, \'\') ILIKE ? OR COALESCE(p.description, \'\') ILIKE ?)';
    $values = [$businessId, $term, $term, $term];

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

    // The database sends variant as JSON text; the page needs it as an object.
    foreach ($products as $index => $product) {
        $products[$index]['variant'] = json_decode($product['variant'], true) ?: new stdClass();
    }

    Response::ok($products);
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