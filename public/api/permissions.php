<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST']);
$user = Auth::requireRole(['owner']);
$db = Database::connect();
$businessId = (int) $user['business_id'];
$features = ['repairs', 'purchases', 'customers', 'warranties', 'accounting', 'reports', 'audit', 'user_management', 'settings'];
$roles = ['owner', 'manager', 'cashier', 'technician', 'bookkeeper'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $db->prepare('SELECT role, feature, can_view, can_create, can_edit, can_delete FROM role_permissions WHERE business_id = ?');
    $stmt->execute([$businessId]);
    $custom = [];
    foreach ($stmt->fetchAll() as $permission) {
        $custom[$permission['role']][$permission['feature']] = [
            'view' => Auth::boolValue($permission['can_view']), 'create' => Auth::boolValue($permission['can_create']),
            'edit' => Auth::boolValue($permission['can_edit']), 'delete' => Auth::boolValue($permission['can_delete']),
        ];
    }
    $modulesQuery = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'modules'");
    $modulesQuery->execute([$businessId]);
    $modulesJson = $modulesQuery->fetchColumn();
    $modules = $modulesJson ? json_decode($modulesJson, true) : [];
    $defaults = Auth::defaultFeaturePermissions();
    $matrix = [];
    foreach ($roles as $role) {
        foreach ($features as $feature) {
            $default = $role === 'owner'
                ? ['view' => true, 'create' => true, 'edit' => true, 'delete' => true]
                : ($defaults[$role][$feature] ?? ['view' => false, 'create' => false, 'edit' => false, 'delete' => false]);
            $matrix[$role][$feature] = $custom[$role][$feature] ?? $default;
        }
    }
    Response::ok(['roles' => $roles, 'features' => $features, 'permissions' => $matrix, 'modules' => is_array($modules) ? $modules : []]);
}

Auth::checkCsrf();
$input = Response::readJson();
$action = $input['action'] ?? '';
if ($action === 'save_permissions') {
    savePermissions($db, $businessId, $user, $roles, $features, $input['permissions'] ?? null, $input['modules'] ?? null);
}
if ($action === 'save_modules') {
    saveModules($db, $businessId, $user, $features, $input['modules'] ?? null);
}
Response::error('Unknown permissions action');

function savePermissions($db, $businessId, $actor, $roles, $features, $permissions, $modules = null)
{
    if (!is_array($permissions) || count($permissions) > 100) {
        Response::error('Provide a valid list of role permissions');
    }
    $clean = [];
    foreach ($permissions as $permission) {
        $role = $permission['role'] ?? '';
        $feature = $permission['feature'] ?? '';
        if (!in_array($role, $roles, true) || $role === 'owner' || !in_array($feature, $features, true)) {
            Response::error('Owner permissions are fixed and the role or feature is invalid');
        }
        $actions = $permission['actions'] ?? null;
        if (!is_array($actions)) {
            Response::error('Each role permission needs an actions object');
        }
        $row = ['role' => $role, 'feature' => $feature];
        foreach (['view', 'create', 'edit', 'delete'] as $action) {
            if (!isset($actions[$action]) || !is_bool($actions[$action])) {
                Response::error('Each action permission must be true or false');
            }
            $row[$action] = $actions[$action];
        }
        $clean[] = $row;
    }
    $cleanModules = $modules === null ? null : cleanModuleSettings($modules, $features);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO role_permissions (business_id, role, feature, can_view, can_create, can_edit, can_delete)
             VALUES (?, ?::user_role, ?, ?, ?, ?, ?)
             ON CONFLICT (business_id, role, feature) DO UPDATE SET
                can_view = EXCLUDED.can_view, can_create = EXCLUDED.can_create,
                can_edit = EXCLUDED.can_edit, can_delete = EXCLUDED.can_delete'
        );
        foreach ($clean as $row) {
            $stmt->execute([
                $businessId, $row['role'], $row['feature'],
                Database::bool($row['view']), Database::bool($row['create']),
                Database::bool($row['edit']), Database::bool($row['delete']),
            ]);
        }
        if ($cleanModules !== null) {
            $moduleStmt = $db->prepare(
                "INSERT INTO settings (business_id, key, value) VALUES (?, 'modules', ?::jsonb)
                 ON CONFLICT (business_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()"
            );
            $moduleStmt->execute([$businessId, json_encode($cleanModules)]);
        }
        Audit::record($db, $businessId, $actor['id'], 'permissions_updated', 'role_permissions', null, null, ['permissions' => $clean]);
        if ($cleanModules !== null) {
            Audit::record($db, $businessId, $actor['id'], 'modules_updated', 'settings', null, null, $cleanModules);
        }
        $db->commit();
        Response::ok(['updated' => count($clean)]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function saveModules($db, $businessId, $actor, $features, $modules)
{
    $clean = cleanModuleSettings($modules, $features);
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            "INSERT INTO settings (business_id, key, value) VALUES (?, 'modules', ?::jsonb)
             ON CONFLICT (business_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()"
        );
        $stmt->execute([$businessId, json_encode($clean)]);
        Audit::record($db, $businessId, $actor['id'], 'modules_updated', 'settings', null, null, $clean);
        $db->commit();
        Response::ok(['modules' => $clean]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function cleanModuleSettings($modules, $features)
{
    if (!is_array($modules) || count($modules) > count($features)) {
        Response::error('Provide a valid module settings object');
    }
    $clean = [];
    foreach ($modules as $feature => $enabled) {
        if (!in_array($feature, $features, true) || !is_bool($enabled)) {
            Response::error('Module names and enabled values are invalid');
        }
        $clean[$feature] = $enabled;
    }
    return $clean;
}
