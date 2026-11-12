<?php

// Every API file starts with:
// require_once __DIR__ . '/../../src/bootstrap.php';   (adjust the ../ to the folder depth)

require_once __DIR__ . '/Env.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Audit.php';
require_once __DIR__ . '/PublicForms.php';
require_once __DIR__ . '/Gemini.php';
require_once __DIR__ . '/Rag.php';
require_once __DIR__ . '/AiTools.php';
require_once __DIR__ . '/AiChat.php';
require_once __DIR__ . '/AiPolicy.php';
require_once __DIR__ . '/SimpleRag.php';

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

session_name(env('SESSION_NAME', 'msmease_session'));
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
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
