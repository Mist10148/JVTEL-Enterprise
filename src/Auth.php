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

        if (!$user || !$user['is_active']) {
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

        $_SESSION['last_activity'] = time();
        return $_SESSION['user'];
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

    public static function csrfToken()
    {
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }

        return $_SESSION['csrf_token'];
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
