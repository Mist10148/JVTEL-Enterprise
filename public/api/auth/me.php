<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['GET']);

$user = Auth::requireLogin();

Response::ok([
    'user' => $user,
    'csrf_token' => Auth::csrfToken(),
]);
