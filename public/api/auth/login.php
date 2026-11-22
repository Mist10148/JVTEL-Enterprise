<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['POST']);

$input = Response::readJson();
$email = trim($input['email'] ?? '');
$password = $input['password'] ?? '';

if ($email === '' || $password === '') {
    Response::error('Email and password are required');
}

$user = Auth::login($email, $password);

if ($user === null) {
    Response::error('Wrong email or password', 401);
}

Response::ok([
    'user' => $user,
    'csrf_token' => Auth::csrfToken(),
    'permissions' => Auth::permissionsFor($user),
]);
