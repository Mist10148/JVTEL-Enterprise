<?php

// Public, read-only store information for the website header, footer, Home, About,
// Services and FAQ pages. Only fields meant for customers are returned.
require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);

$db = Database::connect();
$businessId = (int) env('DEFAULT_BUSINESS_ID', 1);

$stmt = $db->prepare(
    'SELECT name, tagline, logo_url, address, phone, email, messenger_url, facebook_url, hours
     FROM businesses WHERE id = ?'
);
$stmt->execute([$businessId]);
$business = $stmt->fetch();

if (!$business) {
    Response::error('Store information is unavailable', 404);
}

$faqs = $db->prepare(
    'SELECT id, question, answer FROM faqs
     WHERE business_id = ? AND is_published = true
     ORDER BY sort_order, id'
);
$faqs->execute([$businessId]);

$services = $db->prepare(
    "SELECT id, name FROM categories WHERE business_id = ? AND type = 'service' ORDER BY name"
);
$services->execute([$businessId]);

Response::ok([
    'business' => $business,
    'faqs' => $faqs->fetchAll(),
    'services' => $services->fetchAll(),
    'repair_services' => publicRepairServices($db, $businessId),
]);

// Repair starting prices from the repair_services setting. Only the name, description
// and starting price of each item, plus the pricing note, reach the website.
function publicRepairServices($db, $businessId)
{
    $stmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'repair_services'");
    $stmt->execute([$businessId]);
    $value = json_decode((string) $stmt->fetchColumn(), true);
    $items = [];

    foreach ((is_array($value) && is_array($value['items'] ?? null)) ? $value['items'] : [] as $item) {
        if (!is_array($item) || trim((string) ($item['name'] ?? '')) === '' || !is_numeric($item['starting_price'] ?? null)) {
            continue;
        }

        $items[] = [
            'name' => trim((string) $item['name']),
            'description' => trim((string) ($item['description'] ?? '')),
            'starting_price' => (float) $item['starting_price'],
        ];
    }

    return [
        'note' => is_array($value) ? trim((string) ($value['note'] ?? '')) : '',
        'items' => $items,
    ];
}
