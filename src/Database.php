<?php

class Database
{
    private static $pdo = null;

    // Returns one shared PDO connection to the Supabase PostgreSQL database.
    public static function connect()
    {
        if (self::$pdo !== null) {
            return self::$pdo;
        }

        $host = env('DB_HOST');
        $port = env('DB_PORT', '5432');
        $name = env('DB_NAME', 'postgres');
        $sslmode = env('DB_SSLMODE', 'require');

        $dsn = "pgsql:host=$host;port=$port;dbname=$name;sslmode=$sslmode";

        self::$pdo = new PDO($dsn, env('DB_USER'), env('DB_PASSWORD'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);

        return self::$pdo;
    }
}
