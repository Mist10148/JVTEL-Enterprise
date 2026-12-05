<?php

// Vercel entry point for every /api/*.php request.
//
// Vercel turns each PHP entry file into its own serverless function, and the Hobby plan
// allows at most 12 per deployment. vercel.json sends all API requests here instead, so
// the whole API counts as one function. Local servers (php -S, XAMPP) never use this file:
// they run public/api/*.php directly.
//
// This file must stay at the top level (no function around the require) so each endpoint
// runs in the global scope, exactly as it does locally.

$apiRoot = realpath(__DIR__ . '/../public/api');

// vercel.json passes the requested path as ?__endpoint=...; fall back to the request URI.
$endpoint = $_GET['__endpoint'] ?? '';
if ($endpoint === '') {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
    $endpoint = preg_replace('#^/api/#', '', $path);
}

// Hide the routing parameter from the endpoint.
unset($_GET['__endpoint'], $_REQUEST['__endpoint']);
$_SERVER['QUERY_STRING'] = http_build_query($_GET);

// Only plain names like "site.php" or "auth/login.php" inside public/api are allowed.
$routedFile = false;
if (preg_match('#^[a-z0-9_-]+(/[a-z0-9_-]+)*\.php$#i', $endpoint)) {
    $routedFile = realpath($apiRoot . '/' . $endpoint);
}

if ($routedFile === false || strpos($routedFile, $apiRoot . DIRECTORY_SEPARATOR) !== 0 || !is_file($routedFile)) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['ok' => false, 'data' => null, 'error' => 'Not found']);
    exit;
}

// Leave no router variables behind in the endpoint's global scope except the path itself.
unset($apiRoot, $endpoint, $path);

require $routedFile;
