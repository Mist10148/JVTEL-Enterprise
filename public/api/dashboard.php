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
$stock = $db->prepare('SELECT id, sku, name, stock_qty, reorder_point, (SELECT name FROM categories c WHERE c.id = p.category_id AND c.business_id = p.business_id) AS category FROM products p WHERE business_id = ? AND stock_qty <= reorder_point ORDER BY stock_qty, name LIMIT 12');
$stock->execute([$businessId]);
$repairs = $db->prepare("SELECT status, COUNT(*) AS job_count FROM repair_jobs WHERE business_id = ? AND status NOT IN ('released','cancelled') GROUP BY status ORDER BY status");
$repairs->execute([$businessId]);
$repairRows = $repairs->fetchAll();
$open = 0;
$ready = 0;
$overdue = $db->prepare("SELECT COUNT(*) FROM repair_jobs WHERE business_id = ? AND promised_on < current_date AND status NOT IN ('released','cancelled')");
$overdue->execute([$businessId]);
foreach ($repairRows as $row) {
    $open += (int) $row['job_count'];
    if ($row['status'] === 'ready') $ready = (int) $row['job_count'];
}
Response::ok(['date' => $today, 'sales' => $sales->fetch(), 'low_stock' => $stock->fetchAll(), 'repairs' => $repairRows, 'repair_open' => $open, 'repair_ready' => $ready, 'repair_overdue' => (int) $overdue->fetchColumn()]);
