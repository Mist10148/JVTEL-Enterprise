<?php

// Customer reviews.
//   GET  (public)  ?limit=n          -> approved reviews only
//   POST (public)  name, rating, msg -> saved as pending until staff approve it
//   GET  (staff)   ?view=all         -> every review, including pending
//   PUT  (staff)   id, action=approve|hide|delete
require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$method = $_SERVER['REQUEST_METHOD'];
$db = Database::connect();
$publicBusinessId = (int) env('DEFAULT_BUSINESS_ID', 1);

if ($method === 'GET' && ($_GET['view'] ?? '') !== 'all') {
    $limit = filter_var($_GET['limit'] ?? 50, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100]]) ?: 50;
    $stmt = $db->prepare(
        'SELECT id, customer_name, rating, message, photo_url, created_at FROM testimonials
         WHERE business_id = ? AND is_approved = true
         ORDER BY created_at DESC LIMIT ' . (int) $limit
    );
    $stmt->execute([$publicBusinessId]);
    Response::ok($stmt->fetchAll());
}

if ($method === 'POST') {
    $input = Response::readJson();
    if (!PublicForms::guard($db, $publicBusinessId, 'testimonials', $input, 3)) {
        Response::ok(['received' => true, 'pending' => true], 201);
    }
    $name = PublicForms::text($input, 'customer_name', 'Name', 80);
    $message = PublicForms::text($input, 'message', 'Review', 1000);
    $rating = filter_var($input['rating'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 5]]);
    if ($rating === false || $rating === null) {
        Response::error('Choose a rating from 1 to 5 stars');
    }
    $stmt = $db->prepare(
        'INSERT INTO testimonials (business_id, customer_name, rating, message, is_approved) VALUES (?, ?, ?, ?, false)'
    );
    $stmt->execute([$publicBusinessId, $name, $rating, $message]);
    Response::ok(['received' => true, 'pending' => true], 201);
}

$user = Auth::requireFeature('website', $method === 'GET' ? 'view' : 'edit');
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $stmt = $db->prepare(
        'SELECT id, customer_name, rating, message, photo_url, is_approved, created_at FROM testimonials
         WHERE business_id = ? ORDER BY is_approved, created_at DESC LIMIT 300'
    );
    $stmt->execute([$businessId]);
    Response::ok($stmt->fetchAll());
}

Auth::checkCsrf();
$input = Response::readJson();
$id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
$action = $input['action'] ?? '';
if (!$id || !in_array($action, ['approve', 'hide', 'delete'], true)) {
    Response::error('Choose a review and approve, hide or delete');
}

$db->beginTransaction();
try {
    $stmt = $db->prepare('SELECT id, customer_name, rating, message, is_approved FROM testimonials WHERE id = ? AND business_id = ? FOR UPDATE');
    $stmt->execute([$id, $businessId]);
    $old = $stmt->fetch();
    if (!$old) {
        $db->rollBack();
        Response::error('Review was not found', 404);
    }
    if ($action === 'delete') {
        $db->prepare('DELETE FROM testimonials WHERE id = ? AND business_id = ?')->execute([$id, $businessId]);
    } else {
        $db->prepare('UPDATE testimonials SET is_approved = ? WHERE id = ? AND business_id = ?')
            ->execute([Database::bool($action === 'approve'), $id, $businessId]);
    }
    Audit::record($db, $businessId, $user['id'], 'testimonial_' . ($action === 'approve' ? 'approved' : ($action === 'hide' ? 'hidden' : 'deleted')),
        'testimonials', $id, $old, $action === 'delete' ? null : ['is_approved' => $action === 'approve']);
    $db->commit();
} catch (Throwable $e) {
    if ($db->inTransaction()) $db->rollBack();
    throw $e;
}
Response::ok(['id' => $id, 'action' => $action]);
