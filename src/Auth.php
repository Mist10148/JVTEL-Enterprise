<?php

class Auth
{
    // Checks email + password. Returns the user (without password) or null.
    public static function login($email, $password)
    {
        $db = Database::connect();

        $stmt = $db->prepare(
            'SELECT id, business_id, name, email, password_hash, role, is_active
             FROM users
             WHERE business_id = ? AND lower(email) = lower(?)'
        );
        $stmt->execute([env('DEFAULT_BUSINESS_ID', 1), $email]);
        $user = $stmt->fetch();

        if (!$user || !self::boolValue($user['is_active'])) {
            return null;
        }

        if (!password_verify($password, $user['password_hash'])) {
            return null;
        }

        // New session id after login so an old (stolen) id stops working.
        session_regenerate_id(true);

        unset($user['password_hash']);
        $_SESSION['user'] = $user;
        $_SESSION['last_activity'] = time();

        $update = $db->prepare('UPDATE users SET last_login_at = now() WHERE id = ?');
        $update->execute([$user['id']]);

        return $user;
    }

    public static function logout()
    {
        $_SESSION = [];
        session_destroy();
    }

    // Returns the signed-in user, or null. Also handles auto sign-out.
    public static function user()
    {
        if (empty($_SESSION['user'])) {
            return null;
        }

        $lifetime = (int) env('SESSION_LIFETIME', 1800);
        $lastActivity = $_SESSION['last_activity'] ?? 0;

        if (time() - $lastActivity > $lifetime) {
            self::logout();
            return null;
        }

        $storedUser = $_SESSION['user'];
        $stmt = Database::connect()->prepare(
            'SELECT id, business_id, name, email, role, is_active
             FROM users WHERE id = ? AND business_id = ?'
        );
        $stmt->execute([$storedUser['id'], $storedUser['business_id']]);
        $currentUser = $stmt->fetch();
        if (!$currentUser || !self::boolValue($currentUser['is_active'])) {
            self::logout();
            return null;
        }
        unset($currentUser['is_active']);
        $_SESSION['user'] = $currentUser;

        $_SESSION['last_activity'] = time();
        return $currentUser;
    }

    // Use at the top of any staff-only endpoint.
    public static function requireLogin()
    {
        $user = self::user();

        if ($user === null) {
            Response::error('Please sign in first', 401);
        }

        return $user;
    }

    // Example: Auth::requireRole(['owner', 'manager']);
    public static function requireRole($roles)
    {
        $user = self::requireLogin();

        if (!in_array($user['role'], $roles)) {
            Response::error('You do not have access to this', 403);
        }

        return $user;
    }

    // Every feature that role permissions and module switches can control.
    public const FEATURES = [
        'dashboard', 'sales', 'inventory', 'repairs', 'purchases', 'customers', 'warranties',
        'website', 'accounting', 'reports', 'audit', 'user_management', 'settings',
    ];
    public const ACTIONS = ['view', 'create', 'edit', 'delete'];

    public static function requireFeature($feature, $action = 'view')
    {
        $user = self::requireLogin();
        if (!in_array($feature, self::FEATURES, true) || !in_array($action, self::ACTIONS, true)) {
            Response::error('Unknown access permission', 500);
        }

        $permissions = self::permissionsFor($user);
        if (!array_key_exists($feature, $permissions)) {
            Response::error('This module is currently disabled for the business', 403);
        }
        if (empty($permissions[$feature][$action])) {
            Response::error('You do not have access to this', 403);
        }
        return $user;
    }

    // Returns [feature => [view, create, edit, delete]] for the user, after applying
    // module switches (disabled modules are left out) and any custom role permissions.
    // The admin menu uses this, so it shows exactly what the API will allow.
    public static function permissionsFor($user)
    {
        $db = Database::connect();
        $moduleStmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'modules'");
        $moduleStmt->execute([$user['business_id']]);
        $moduleValue = $moduleStmt->fetchColumn();
        $modules = $moduleValue ? json_decode($moduleValue, true) : [];
        $modules = is_array($modules) ? $modules : [];

        $custom = [];
        if ($user['role'] !== 'owner') {
            $stmt = $db->prepare(
                'SELECT feature, can_view, can_create, can_edit, can_delete FROM role_permissions
                 WHERE business_id = ? AND role = ?::user_role'
            );
            $stmt->execute([$user['business_id'], $user['role']]);
            foreach ($stmt->fetchAll() as $row) {
                $custom[$row['feature']] = [
                    'view' => self::boolValue($row['can_view']), 'create' => self::boolValue($row['can_create']),
                    'edit' => self::boolValue($row['can_edit']), 'delete' => self::boolValue($row['can_delete']),
                ];
            }
        }

        $defaults = self::defaultFeaturePermissions();
        $result = [];
        foreach (self::FEATURES as $feature) {
            if (($modules[$feature] ?? true) === false) {
                continue;
            }
            if ($user['role'] === 'owner') {
                $result[$feature] = array_fill_keys(self::ACTIONS, true);
                continue;
            }
            $granted = $custom[$feature] ?? ($defaults[$user['role']][$feature] ?? []);
            $actions = [];
            foreach (self::ACTIONS as $action) {
                $actions[$action] = !empty($granted[$action]);
            }
            $result[$feature] = $actions;
        }
        return $result;
    }

    // Default access by role, following the PRD role table. The owner always has everything.
    public static function defaultFeaturePermissions()
    {
        return [
            'manager' => [
                'dashboard' => ['view' => true],
                'inventory' => ['view' => true, 'create' => true, 'edit' => true],
                'sales' => ['view' => true, 'create' => true],
                'repairs' => ['view' => true, 'create' => true, 'edit' => true],
                'purchases' => ['view' => true, 'create' => true, 'edit' => true],
                'customers' => ['view' => true, 'create' => true, 'edit' => true],
                'warranties' => ['view' => true, 'create' => true, 'edit' => true],
                'website' => ['view' => true, 'edit' => true],
                'reports' => ['view' => true], 'audit' => ['view' => true],
            ],
            'cashier' => [
                'sales' => ['view' => true, 'create' => true],
                'inventory' => ['view' => true],
                'repairs' => ['view' => true, 'create' => true],
                'customers' => ['view' => true, 'create' => true],
                'warranties' => ['view' => true],
            ],
            'technician' => [
                // Parts inventory only; inventory.php filters the list to repair parts.
                'inventory' => ['view' => true],
                'repairs' => ['view' => true, 'create' => true, 'edit' => true],
                'customers' => ['view' => true],
                'warranties' => ['view' => true, 'create' => true, 'edit' => true],
            ],
            'bookkeeper' => [
                'dashboard' => ['view' => true],
                'accounting' => ['view' => true, 'create' => true, 'edit' => true],
                'reports' => ['view' => true],
            ],
        ];
    }

    public static function csrfToken()
    {
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['csrf_token'];
    }

    public static function boolValue($value)
    {
        return in_array($value, [true, 1, '1', 't', 'true', 'TRUE'], true);
    }

    // Call this in POST/PUT/DELETE endpoints for signed-in users.
    // api.js sends the token in the X-CSRF-Token header automatically.
    public static function checkCsrf()
    {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

        if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $sent)) {
            Response::error('Invalid or missing CSRF token', 419);
        }
    }
}
