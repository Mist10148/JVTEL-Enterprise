<?php

// Staff assistant. Same SimpleRag as the public chatbot, but with staff facts
// (stock counts, and today's sales for owners and managers). See src/SimpleRag.php.
require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['POST']);
$user = Auth::requireLogin();
Auth::checkCsrf();

$input = Response::readJson();
$message = trim((string) ($input['message'] ?? ''));
if ($message === '' || mb_strlen($message) > 1000) {
    Response::error('Message must be between 1 and 1000 characters');
}

SimpleRag::rateLimit('staff');

$db = Database::connect();

try {
    // The role and permissions come from the server session, never from the browser.
    $permissions = Auth::permissionsFor($user);
    $facts = SimpleRag::staffFacts($db, (int) $user['business_id'], $user['role'], $permissions);
    Response::ok(SimpleRag::ask($message, $facts, 'staff'));
} catch (Throwable $error) {
    Response::ok(['answer' => 'The assistant is unavailable right now. Please use the related screen.', 'sources' => [], 'handoff' => true]);
}
