<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['GET']);

$user = Auth::requireLogin();

Response::ok([
    'user' => $user,
    'csrf_token' => Auth::csrfToken(),
    // Lets the admin menu hide links the API would refuse anyway.
    'permissions' => Auth::permissionsFor($user),
    // Seconds of inactivity before the server signs the user out (PRD US-05).
    'session_lifetime' => (int) env('SESSION_LIFETIME', 1800),
]);
