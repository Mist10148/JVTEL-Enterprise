<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET']);
$db = Database::connect();
$businessId = (int) env('DEFAULT_BUSINESS_ID', 1);
$limit = filter_var($_GET['limit'] ?? 50, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100]]) ?: 50;
$stmt = $db->prepare('SELECT id, customer_name, rating, message, photo_url, created_at FROM testimonials WHERE business_id = ? AND is_approved = true ORDER BY created_at DESC LIMIT ' . (int) $limit);
$stmt->execute([$businessId]);
Response::ok($stmt->fetchAll());
