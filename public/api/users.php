<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);
$owner = Auth::requireRole(['owner']);
$db = Database::connect();

$stmt = $db->prepare(
    'SELECT id, name, email, role, is_active, last_login_at, created_at
     FROM users
     WHERE business_id = ?
     ORDER BY is_active DESC, name'
);
$stmt->execute([$owner['business_id']]);
$staff = $stmt->fetchAll();

foreach ($staff as &$member) {
    $member['is_active'] = Auth::boolValue($member['is_active']);
}
unset($member);

Response::ok($staff);
