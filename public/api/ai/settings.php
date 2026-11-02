<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['GET', 'PUT']);

$user = Auth::requireLogin();
$db = Database::connect();
$businessId = (int) $user['business_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    Response::ok([
        'configuration' => AiPolicy::configuration($db, $businessId),
        'can_manage' => $user['role'] === 'owner',
    ]);
}

Auth::requireRole(['owner']);
Auth::checkCsrf();

try {
    $configuration = AiPolicy::updateConfiguration($db, $businessId, Response::readJson());
    Response::ok(['configuration' => $configuration]);
} catch (InvalidArgumentException $error) {
    Response::error($error->getMessage());
}
