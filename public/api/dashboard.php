<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET']);
// Owner, manager and bookkeeper by default (PRD); other roles land on their own module.
$user = Auth::requireFeature('dashboard', 'view');
$db = Database::connect();
$businessId = (int) $user['business_id'];
$summary = SalesSummary::today($db, $businessId);

$counts = $db->prepare('SELECT
    COUNT(*) FILTER (WHERE stock_qty > 0 AND stock_qty <= reorder_point) AS low_stock_count,
    COUNT(*) FILTER (WHERE stock_qty <= 0) AS out_of_stock_count
    FROM products WHERE business_id = ? AND track_stock');
$counts->execute([$businessId]);
$stockCounts = $counts->fetch();

$stock = $db->prepare('SELECT p.id, p.sku, p.name, p.stock_qty, p.reorder_point, c.name AS category
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
    WHERE p.business_id = ? AND p.track_stock AND p.stock_qty <= p.reorder_point
    ORDER BY p.stock_qty, p.name, p.id LIMIT 12');
$stock->execute([$businessId]);

Response::ok($summary + $stockCounts + ['low_stock' => $stock->fetchAll()]);
