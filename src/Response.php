<?php

// Every API endpoint answers with the same JSON shape:
// { "ok": true/false, "data": ..., "error": ... }
class Response
{
    public static function ok($data = null, $statusCode = 200)
    {
        self::send([
            'ok' => true,
            'data' => $data,
            'error' => null,
        ], $statusCode);
    }

    public static function error($message, $statusCode = 400)
    {
        self::send([
            'ok' => false,
            'data' => null,
            'error' => $message,
        ], $statusCode);
    }

    // Reads the JSON body sent by fetch() and returns it as an array.
    public static function readJson()
    {
        $body = file_get_contents('php://input');
        $data = json_decode($body, true);

        if (!is_array($data)) {
            return [];
        }

        return $data;
    }

    // Stops the request if the HTTP method is not one of the allowed ones.
    public static function allowMethods($methods)
    {
        if (!in_array($_SERVER['REQUEST_METHOD'], $methods)) {
            self::error('Method not allowed', 405);
        }
    }

    private static function send($payload, $statusCode)
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload);
        exit;
    }
}
