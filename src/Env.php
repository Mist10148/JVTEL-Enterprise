<?php

class Env
{
    // Reads the .env file and puts every KEY=value pair into $_ENV.
    public static function load($path)
    {
        if (!file_exists($path)) {
            return;
        }

        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);

        foreach ($lines as $line) {
            $line = trim($line);

            if ($line === '' || $line[0] === '#') {
                continue;
            }

            if (strpos($line, '=') === false) {
                continue;
            }

            list($key, $value) = explode('=', $line, 2);
            $key = trim($key);

            // Remove inline comments like: APP_DEBUG=true   # show errors
            $commentPos = strpos($value, ' #');
            if ($commentPos !== false) {
                $value = substr($value, 0, $commentPos);
            }

            $value = trim($value);
            $value = trim($value, '"\'');

            $_ENV[$key] = $value;
        }
    }
}

// Shortcut so other files can write env('DB_HOST') instead of $_ENV['DB_HOST'].
// Values from the .env file win. Hosts such as Vercel have no .env file and pass
// settings as real environment variables, which PHP exposes through getenv().
function env($key, $default = null)
{
    $value = $_ENV[$key] ?? getenv($key);

    if ($value === false || $value === null || $value === '') {
        return $default;
    }

    if ($value === 'true') {
        return true;
    }
    if ($value === 'false') {
        return false;
    }

    return $value;
}
