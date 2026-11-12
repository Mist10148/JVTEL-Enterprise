<?php

// Public website chatbot. Answers visitors using only public shop facts (see src/SimpleRag.php).
require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['POST']);
$input = Response::readJson();
$message = trim((string) ($input['message'] ?? ''));
if ($message === '' || mb_strlen($message) > 1000) {
    Response::error('Message must be between 1 and 1000 characters');
}

SimpleRag::rateLimit('public');

$db = Database::connect();
$businessId = (int) env('DEFAULT_BUSINESS_ID', 1);

try {
    $result = SimpleRag::ask($message, SimpleRag::publicFacts($db, $businessId), 'public');
} catch (Throwable $error) {
    $result = ['answer' => 'I cannot answer that right now. Please contact JVTEL directly.', 'sources' => [], 'handoff' => true];
}

// "Contact JVTEL" opens the shop's Messenger when it is a real Messenger link, otherwise the Contact page.
$stmt = $db->prepare('SELECT messenger_url FROM businesses WHERE id = ?');
$stmt->execute([$businessId]);
$url = (string) $stmt->fetchColumn();
$host = strtolower((string) parse_url($url, PHP_URL_HOST));
$isMessenger = parse_url($url, PHP_URL_SCHEME) === 'https' && in_array($host, ['m.me', 'www.messenger.com', 'messenger.com'], true);

Response::ok($result + ['handoff_url' => $isMessenger ? $url : 'contact.html']);
