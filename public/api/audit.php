<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET']);
$user = Auth::requireFeature('audit', 'view');
$businessId = (int) $user['business_id'];
$from = trim($_GET['from'] ?? '');
$to = trim($_GET['to'] ?? '');
$action = trim($_GET['action'] ?? '');
$entity = trim($_GET['entity'] ?? '');
$search = trim($_GET['q'] ?? '');

if (($from !== '' && !validAuditDate($from)) || ($to !== '' && !validAuditDate($to))) {
    Response::error('Dates must use YYYY-MM-DD format');
}
if ($from !== '' && $to !== '' && $from > $to) {
    Response::error('Start date must be on or before end date');
}

$where = ['a.business_id = ?'];
$params = [$businessId];
if ($from !== '') {
    $where[] = 'a.created_at >= ?::date';
    $params[] = $from;
}
if ($to !== '') {
    $where[] = 'a.created_at < (?::date + interval \'1 day\')';
    $params[] = $to;
}
if ($action !== '') {
    $where[] = 'a.action = ?';
    $params[] = $action;
}
if ($entity !== '') {
    $where[] = 'a.entity = ?';
    $params[] = $entity;
}
if ($search !== '') {
    if (strlen($search) > 100) Response::error('Audit search text is too long');
    $where[] = '(u.name ILIKE ? OR a.action ILIKE ? OR a.entity ILIKE ? OR a.entity_id::text ILIKE ?)';
    $term = '%' . $search . '%';
    array_push($params, $term, $term, $term, $term);
}
$stmt = Database::connect()->prepare(
    'SELECT a.id, a.action, a.entity, a.entity_id, a.old_value, a.new_value, a.created_at,
            a.user_id, u.name AS actor_name, u.email AS actor_email
     FROM audit_log a LEFT JOIN users u ON u.id = a.user_id AND u.business_id = a.business_id
     WHERE ' . implode(' AND ', $where) . ' ORDER BY a.created_at DESC, a.id DESC LIMIT 300'
);
$stmt->execute($params);
Response::ok($stmt->fetchAll());

function validAuditDate($value)
{
    $date = DateTime::createFromFormat('!Y-m-d', $value);
    return $date && $date->format('Y-m-d') === $value;
}
