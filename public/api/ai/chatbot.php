<?php

require_once __DIR__ . '/../../../src/bootstrap.php';
require_once __DIR__ . '/../../../src/PublicChat.php';

Response::allowMethods(['POST']);
$input = Response::readJson();
$message = trim((string) ($input['message'] ?? ''));
if ($message === '' || mb_strlen($message) > 1000) {
    Response::error('Message must be between 1 and 1000 characters');
}

$db = Database::connect();
$businessId = businessId();
AiChat::enforceRateLimit($db, $businessId, 'public', (int) env('AI_PUBLIC_MESSAGES_PER_WINDOW', 20),
    (int) env('AI_PUBLIC_WINDOW_SECONDS', 600), AiChat::clientHash());

try {
    $faqStmt = $db->prepare("SELECT f.question, f.answer, r.content_hash FROM faqs f
        JOIN public_chat_reviews r ON r.business_id = f.business_id AND r.source_type = 'faq' AND r.source_id = f.id
        WHERE f.business_id = ? AND f.is_published = true ORDER BY f.sort_order");
    $faqStmt->execute([$businessId]);
    $productStmt = $db->prepare("SELECT p.name, p.brand, p.selling_price, p.warranty_days, r.content_hash FROM products p
        JOIN public_chat_reviews r ON r.business_id = p.business_id AND r.source_type = 'product' AND r.source_id = p.id
        WHERE p.business_id = ? AND p.is_published = true ORDER BY p.name");
    $productStmt->execute([$businessId]);
    $result = PublicChat::answer($message, $faqStmt->fetchAll(), $productStmt->fetchAll());
    $businessStmt = $db->prepare('SELECT messenger_url FROM businesses WHERE id = ?');
    $businessStmt->execute([$businessId]);
    $url = $businessStmt->fetchColumn();
    $host = strtolower((string) parse_url((string) $url, PHP_URL_HOST));
    $handoffUrl = parse_url((string) $url, PHP_URL_SCHEME) === 'https'
        && in_array($host, ['m.me', 'www.messenger.com', 'messenger.com'], true) ? $url : 'contact.html';
    $requestId = AiChat::record($db, $businessId, null, 'public', $result['handoff'] ? 'fallback' : 'answered', $message, count($result['sources']));
    Response::ok($result + ['handoff_url' => $handoffUrl, 'request_id' => $requestId]);
} catch (Throwable $error) {
    $requestId = AiChat::record($db, $businessId, null, 'public', 'fallback', $message, 0);
    Response::ok(['answer' => 'I cannot answer that here. Please use the Contact page.', 'sources' => [],
        'handoff' => true, 'handoff_url' => 'contact.html', 'request_id' => $requestId]);
}
