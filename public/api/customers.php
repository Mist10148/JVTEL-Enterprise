<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$method = $_SERVER['REQUEST_METHOD'];
$user = Auth::requireFeature('customers', $method === 'GET' ? 'view' : ($method === 'POST' ? 'create' : 'edit'));
$db = Database::connect();
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $customerId = validCustomerId($_GET['id'] ?? null);
    if (isset($_GET['id']) && $customerId === null) {
        Response::error('Customer ID must be a positive whole number');
    }
    if ($customerId !== null) {
        customerProfile($db, $businessId, $customerId);
    }
    listCustomers($db, $businessId);
}

Auth::checkCsrf();
$input = Response::readJson();
if ($method === 'POST') {
    createCustomer($db, $businessId, $user, $input);
}
updateCustomer($db, $businessId, $user, $input);

function listCustomers($db, $businessId)
{
    $search = trim($_GET['q'] ?? '');
    if (strlen($search) > 100) {
        Response::error('Search text is too long');
    }
    $sql = 'SELECT c.id, c.name, c.phone, c.email, c.tags, c.created_at,
                   (SELECT count(*) FROM sales s WHERE s.business_id = c.business_id AND s.customer_id = c.id) AS sale_count,
                   (SELECT count(*) FROM repair_jobs r WHERE r.business_id = c.business_id AND r.customer_id = c.id) AS repair_count
            FROM customers c WHERE c.business_id = ?';
    $params = [$businessId];
    if ($search !== '') {
        $sql .= ' AND (c.name ILIKE ? OR c.phone ILIKE ? OR c.email ILIKE ?)';
        $term = '%' . $search . '%';
        array_push($params, $term, $term, $term);
    }
    $sql .= ' ORDER BY c.name LIMIT 200';
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    Response::ok($stmt->fetchAll());
}

function customerProfile($db, $businessId, $customerId)
{
    $stmt = $db->prepare('SELECT id, name, phone, email, notes, tags, created_at, updated_at FROM customers WHERE id = ? AND business_id = ?');
    $stmt->execute([$customerId, $businessId]);
    $customer = $stmt->fetch();
    if (!$customer) {
        Response::error('Customer was not found', 404);
    }
    $sales = $db->prepare(
        'SELECT id, receipt_no, total, status, created_at FROM sales
         WHERE business_id = ? AND customer_id = ? ORDER BY created_at DESC LIMIT 100'
    );
    $sales->execute([$businessId, $customerId]);
    $repairs = $db->prepare(
        'SELECT id, job_no, device, status, promised_on, released_at, created_at
         FROM repair_jobs WHERE business_id = ? AND customer_id = ? ORDER BY created_at DESC LIMIT 100'
    );
    $repairs->execute([$businessId, $customerId]);
    $warranties = $db->prepare(
        "SELECT w.source_type, w.serial_or_imei, w.receipt_no, w.coverage, w.starts_on, w.ends_on
         FROM warranties w
         WHERE w.business_id = ? AND (
            (w.source_type = 'sale' AND EXISTS (SELECT 1 FROM sales s WHERE s.id = w.source_id AND s.business_id = w.business_id AND s.customer_id = ?))
            OR (w.source_type = 'repair' AND EXISTS (SELECT 1 FROM repair_jobs r WHERE r.id = w.source_id AND r.business_id = w.business_id AND r.customer_id = ?))
         ) ORDER BY w.starts_on DESC LIMIT 100"
    );
    $warranties->execute([$businessId, $customerId, $customerId]);
    $customer['sales'] = $sales->fetchAll();
    $customer['repairs'] = $repairs->fetchAll();
    $customer['warranties'] = $warranties->fetchAll();
    Response::ok($customer);
}

function createCustomer($db, $businessId, $user, $input)
{
    $values = customerValues($input);
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO customers (business_id, name, phone, email, notes, tags)
             VALUES (?, ?, ?, ?, ?, ?::jsonb) RETURNING id, name, phone, email, notes, tags, created_at'
        );
        $stmt->execute([$businessId, $values['name'], $values['phone'], $values['email'], $values['notes'], json_encode($values['tags'])]);
        $customer = $stmt->fetch();
        Audit::record($db, $businessId, $user['id'], 'customer_created', 'customers', $customer['id'], null, [
            'name' => $values['name'], 'phone' => $values['phone'], 'email' => $values['email'],
        ]);
        $db->commit();
        Response::ok($customer, 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function updateCustomer($db, $businessId, $user, $input)
{
    $id = validCustomerId($input['id'] ?? null);
    if ($id === null) {
        Response::error('Customer ID is required');
    }
    $values = customerValues($input);
    $db->beginTransaction();
    try {
        $stmt = $db->prepare('SELECT id, name, phone, email, notes, tags FROM customers WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$id, $businessId]);
        $old = $stmt->fetch();
        if (!$old) {
            $db->rollBack();
            Response::error('Customer was not found', 404);
        }
        $update = $db->prepare(
            'UPDATE customers SET name = ?, phone = ?, email = ?, notes = ?, tags = ?::jsonb
             WHERE id = ? AND business_id = ?'
        );
        $update->execute([$values['name'], $values['phone'], $values['email'], $values['notes'], json_encode($values['tags']), $id, $businessId]);
        Audit::record($db, $businessId, $user['id'], 'customer_updated', 'customers', $id, $old, [
            'name' => $values['name'], 'phone' => $values['phone'], 'email' => $values['email'],
            'notes' => $values['notes'], 'tags' => $values['tags'],
        ]);
        $db->commit();
        Response::ok(['id' => $id] + $values);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function customerValues($input)
{
    $name = trim((string) ($input['name'] ?? ''));
    $phone = trim((string) ($input['phone'] ?? ''));
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $notes = trim((string) ($input['notes'] ?? ''));
    $tags = $input['tags'] ?? [];
    if ($name === '' || strlen($name) > 160) Response::error('Customer name is required and must be under 160 characters');
    if ($phone !== '' && (strlen($phone) > 40 || !preg_match('/^[0-9+().\-\s]+$/', $phone))) Response::error('Enter a valid phone number');
    if ($email !== '' && (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254)) Response::error('Enter a valid email address');
    if (strlen($notes) > 3000) Response::error('Customer notes must be under 3000 characters');
    if (!is_array($tags) || count($tags) > 20) Response::error('Provide up to 20 customer tags');
    $cleanTags = [];
    foreach ($tags as $tag) {
        if (!is_string($tag) || trim($tag) === '' || strlen(trim($tag)) > 40) Response::error('Each customer tag must be 1 to 40 characters');
        $cleanTags[] = trim($tag);
    }
    return [
        'name' => $name, 'phone' => $phone ?: null, 'email' => $email ?: null,
        'notes' => $notes ?: null, 'tags' => array_values(array_unique($cleanTags)),
    ];
}

function validCustomerId($value)
{
    return filter_var($value, FILTER_VALIDATE_INT) && (int) $value > 0 ? (int) $value : null;
}
