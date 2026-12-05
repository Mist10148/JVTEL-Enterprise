<?php

// Every API file starts with:
// require_once __DIR__ . '/../../src/bootstrap.php';   (adjust the ../ to the folder depth)

require_once __DIR__ . '/Env.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Audit.php';
require_once __DIR__ . '/Money.php';
require_once __DIR__ . '/Validation.php';
require_once __DIR__ . '/Gemini.php';
require_once __DIR__ . '/SalesSummary.php';
require_once __DIR__ . '/SimpleRag.php';
require_once __DIR__ . '/DbSessionHandler.php';

Env::load(__DIR__ . '/../.env');

date_default_timezone_set(env('APP_TIMEZONE', 'Asia/Manila'));

if (env('APP_DEBUG', false)) {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
}

// Any uncaught error still returns our normal JSON shape instead of an HTML page.
set_exception_handler(function ($e) {
    $message = 'Something went wrong on the server';

    if (env('APP_DEBUG', false)) {
        $message = $e->getMessage();
    }

    Response::error($message, 500);
});

// PHP deletes idle session files after gc_maxlifetime (24 minutes by default).
// Match it to SESSION_LIFETIME so staff are not signed out earlier than configured.
ini_set('session.gc_maxlifetime', (string) env('SESSION_LIFETIME', 1800));
// Refuse session ids the server never created.
ini_set('session.use_strict_mode', '1');

// Serverless hosts lose session files between requests, so keep sessions in the
// database there. Vercel sets VERCEL=1 on its servers.
$sessionDriver = env('SESSION_DRIVER', env('VERCEL') ? 'database' : 'file');
if ($sessionDriver === 'database') {
    session_set_save_handler(new DbSessionHandler(), true);
}

session_name(env('SESSION_NAME', 'msmease_session'));
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    // Only send the cookie over HTTPS on the live site; local XAMPP uses plain http.
    'secure' => env('APP_ENV', 'development') === 'production',
]);
session_start();

function businessId()
{
    $user = Auth::user();

    if ($user !== null) {
        return (int) $user['business_id'];
    }

    return (int) env('DEFAULT_BUSINESS_ID', 1);
}
