<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET']);
// Owner, manager and bookkeeper by default (PRD); other roles land on their own module.
$user = Auth::requireFeature('dashboard', 'view');
$db = Database::connect();
$businessId = (int) $user['business_id'];
$today = date('Y-m-d');
$sales = $db->prepare("SELECT COUNT(*) AS transaction_count, COALESCE(SUM(total),0) AS sales_total FROM sales WHERE business_id = ? AND status = 'completed' AND created_at >= ?::date AND created_at < (?::date + interval '1 day')");
$sales->execute([$businessId, $today, $today]);
$stock = $db->prepare('SELECT id, sku, name, stock_qty, reorder_point, (SELECT name FROM categories c WHERE c.id = p.category_id AND c.business_id = p.business_id) AS category FROM products p WHERE business_id = ? AND track_stock AND stock_qty <= reorder_point ORDER BY stock_qty, name LIMIT 12');
$stock->execute([$businessId]);
Response::ok(['date' => $today, 'sales' => $sales->fetch(), 'low_stock' => $stock->fetchAll()]);
