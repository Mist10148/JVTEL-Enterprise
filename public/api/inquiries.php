<?php

// Public contact form submissions, and their review by staff with website access.
//   POST (public)  name, email/phone, message      -> saves a new inquiry
//   GET  (staff)   ?status=new|replied|closed      -> list
//   PUT  (staff)   id, status                       -> mark replied/closed
require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$method = $_SERVER['REQUEST_METHOD'];
$db = Database::connect();
const INQUIRY_STATUSES = ['new', 'replied', 'closed'];

if ($method === 'POST') {
    submitInquiry($db, (int) env('DEFAULT_BUSINESS_ID', 1));
}

$user = Auth::requireFeature('website', $method === 'GET' ? 'view' : 'edit');
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $status = trim($_GET['status'] ?? '');
    if ($status !== '' && !in_array($status, INQUIRY_STATUSES, true)) {
        Response::error('Unknown inquiry status');
    }
    $sql = 'SELECT id, name, email, phone, message, status, created_at FROM inquiries WHERE business_id = ?';
    $params = [$businessId];
    if ($status !== '') {
        $sql .= ' AND status = ?';
        $params[] = $status;
    }
    $stmt = $db->prepare($sql . ' ORDER BY created_at DESC LIMIT 200');
    $stmt->execute($params);
    Response::ok($stmt->fetchAll());
}

Auth::checkCsrf();
$input = Response::readJson();
$id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
$status = $input['status'] ?? '';
if (!$id || !in_array($status, INQUIRY_STATUSES, true)) {
    Response::error('Choose an inquiry and a valid status');
}

$db->beginTransaction();
try {
    $stmt = $db->prepare('SELECT id, status FROM inquiries WHERE id = ? AND business_id = ? FOR UPDATE');
    $stmt->execute([$id, $businessId]);
    $old = $stmt->fetch();
    if (!$old) {
        $db->rollBack();
        Response::error('Inquiry was not found', 404);
    }
    $db->prepare('UPDATE inquiries SET status = ? WHERE id = ? AND business_id = ?')->execute([$status, $id, $businessId]);
    Audit::record($db, $businessId, $user['id'], 'inquiry_updated', 'inquiries', $id, ['status' => $old['status']], ['status' => $status]);
    $db->commit();
} catch (Throwable $e) {
    if ($db->inTransaction()) $db->rollBack();
    throw $e;
}
Response::ok(['id' => $id, 'status' => $status]);

function submitInquiry($db, $businessId)
{
    $input = Response::readJson();
    if (!PublicForms::guard($db, $businessId, 'inquiries', $input)) {
        Response::ok(['received' => true], 201);
    }

    $name = PublicForms::text($input, 'name', 'Name', 120);
    $email = PublicForms::text($input, 'email', 'Email', 254, false);
    $phone = PublicForms::text($input, 'phone', 'Phone', 40, false);
    $message = PublicForms::text($input, 'message', 'Message', 2000);

    if ($email === null && $phone === null) {
        Response::error('Add an email address or phone number so we can reply');
    }
    if ($email !== null && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        Response::error('Enter a valid email address');
    }
    if ($phone !== null && !preg_match('/^[0-9+().\-\s]{7,40}$/', $phone)) {
        Response::error('Enter a valid phone number');
    }

    $stmt = $db->prepare(
        "INSERT INTO inquiries (business_id, name, email, phone, message, status) VALUES (?, ?, ?, ?, ?, 'new')"
    );
    $stmt->execute([$businessId, $name, $email === null ? null : strtolower($email), $phone, $message]);
    Response::ok(['received' => true], 201);
}
