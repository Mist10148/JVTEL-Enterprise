<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$user = Auth::requireFeature('user_management', 'view');
$db = Database::connect();
$businessId = (int) $user['business_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    listUsers($db, $businessId);
}

Auth::checkCsrf();
$input = Response::readJson();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (($input['action'] ?? '') === 'reset_password') {
        Auth::requireRole(['owner']);
        resetUserPassword($db, $businessId, $user, $input);
    }
    Auth::requireFeature('user_management', 'create');
    createUser($db, $businessId, $user, $input);
}

Auth::requireFeature('user_management', 'edit');
updateUser($db, $businessId, $user, $input);

function listUsers($db, $businessId)
{
    $search = trim($_GET['q'] ?? '');
    $role = trim($_GET['role'] ?? '');
    $allowedRoles = ['owner', 'manager', 'cashier', 'technician', 'bookkeeper'];
    if ($role !== '' && !in_array($role, $allowedRoles, true)) {
        Response::error('Unknown staff role');
    }
    $where = ['business_id = ?'];
    $params = [$businessId];
    if ($role !== '') {
        $where[] = 'role = ?::user_role';
        $params[] = $role;
    }
    if ($search !== '') {
        $where[] = '(name ILIKE ? OR email ILIKE ?)';
        array_push($params, '%' . $search . '%', '%' . $search . '%');
    }
    $stmt = $db->prepare(
        'SELECT id, name, email, role, is_active, last_login_at, created_at
         FROM users WHERE ' . implode(' AND ', $where) . ' ORDER BY is_active DESC, name LIMIT 300'
    );
    $stmt->execute($params);
    $users = $stmt->fetchAll();
    foreach ($users as &$listedUser) {
        $listedUser['is_active'] = Auth::boolValue($listedUser['is_active']);
    }
    Response::ok($users);
}

function createUser($db, $businessId, $actor, $input)
{
    $name = trim((string) ($input['name'] ?? ''));
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');
    $role = (string) ($input['role'] ?? '');
    validateUserFields($name, $email, $role);
    if ($actor['role'] !== 'owner' && $role === 'owner') {
        Response::error('Only an owner can create another owner account', 403);
    }
    validatePassword($password);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO users (business_id, name, email, password_hash, role)
             VALUES (?, ?, ?, ?, ?::user_role) RETURNING id, name, email, role, is_active, created_at'
        );
        $stmt->execute([$businessId, $name, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
        $created = $stmt->fetch();
        Audit::record($db, $businessId, $actor['id'], 'user_created', 'users', $created['id'], null, [
            'name' => $name, 'email' => $email, 'role' => $role, 'is_active' => true,
        ]);
        $db->commit();
        Response::ok($created, 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function updateUser($db, $businessId, $actor, $input)
{
    $id = validId($input['id'] ?? null);
    if ($id === null) {
        Response::error('Staff user ID is required');
    }
    $db->beginTransaction();
    try {
        $stmt = $db->prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$id, $businessId]);
        $old = $stmt->fetch();
        if (!$old) {
            $db->rollBack();
            Response::error('Staff account was not found', 404);
        }

        $name = trim((string) ($input['name'] ?? $old['name']));
        $email = strtolower(trim((string) ($input['email'] ?? $old['email'])));
        $role = (string) ($input['role'] ?? $old['role']);
        $isActive = array_key_exists('is_active', $input) ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) : Auth::boolValue($old['is_active']);
        validateUserFields($name, $email, $role);
        if ($isActive === null) {
            $db->rollBack();
            Response::error('Account active state must be true or false');
        }
        if ((int) $id === (int) $actor['id'] && (!$isActive || $role !== 'owner')) {
            $db->rollBack();
            Response::error('You cannot deactivate yourself or remove your own owner access');
        }
        if ($actor['role'] !== 'owner' && ($old['role'] === 'owner' || $role === 'owner')) {
            $db->rollBack();
            Response::error('Only an owner can change owner accounts or grant owner access', 403);
        }
        if ($old['role'] === 'owner' && (!$isActive || $role !== 'owner')) {
            $others = $db->prepare("SELECT count(*) FROM users WHERE business_id = ? AND role = 'owner' AND is_active = true AND id <> ?");
            $others->execute([$businessId, $id]);
            if ((int) $others->fetchColumn() === 0) {
                $db->rollBack();
                Response::error('The business must retain at least one active owner');
            }
        }

        $update = $db->prepare(
            'UPDATE users SET name = ?, email = ?, role = ?::user_role, is_active = ?
             WHERE id = ? AND business_id = ?'
        );
        $update->execute([$name, $email, $role, Database::bool($isActive), $id, $businessId]);
        $newValue = ['name' => $name, 'email' => $email, 'role' => $role, 'is_active' => $isActive];
        Audit::record($db, $businessId, $actor['id'], 'user_updated', 'users', $id, $old, $newValue);
        $db->commit();
        Response::ok(['id' => $id] + $newValue);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function resetUserPassword($db, $businessId, $actor, $input)
{
    $id = validId($input['id'] ?? null);
    $password = (string) ($input['new_password'] ?? '');
    if ($id === null) {
        Response::error('Staff user ID is required');
    }
    validatePassword($password);
    $stmt = $db->prepare('SELECT id FROM users WHERE id = ? AND business_id = ?');
    $stmt->execute([$id, $businessId]);
    if (!$stmt->fetchColumn()) {
        Response::error('Staff account was not found', 404);
    }
    $db->beginTransaction();
    try {
        $update = $db->prepare('UPDATE users SET password_hash = ? WHERE id = ? AND business_id = ?');
        $update->execute([password_hash($password, PASSWORD_DEFAULT), $id, $businessId]);
        Audit::record($db, $businessId, $actor['id'], 'user_password_reset', 'users', $id, null, ['reset' => true]);
        $db->commit();
        Response::ok(['id' => $id, 'password_reset' => true]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function validateUserFields($name, $email, $role)
{
    if ($name === '' || strlen($name) > 120) {
        Response::error('Name is required and must be under 120 characters');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
        Response::error('Enter a valid email address');
    }
    if (!in_array($role, ['owner', 'manager', 'cashier', 'technician', 'bookkeeper'], true)) {
        Response::error('Select a valid staff role');
    }
}

function validatePassword($password)
{
    if (strlen($password) < 12 || strlen($password) > 200) {
        Response::error('Password must be between 12 and 200 characters');
    }
}

function validId($value)
{
    return filter_var($value, FILTER_VALIDATE_INT) && (int) $value > 0 ? (int) $value : null;
}
