<?php

// Spam and abuse checks shared by the public contact and review forms.
class PublicForms
{
    // Call before saving a public submission. Stops the request on failure.
    // Returns false when the hidden honeypot field was filled (a bot): the caller
    // should answer "ok" without saving, so the bot learns nothing.
    public static function guard($db, $businessId, $table, $input, $perSession = 5, $windowSeconds = 600, $perHour = 60)
    {
        self::checkOrigin();

        if (trim((string) ($input['website'] ?? '')) !== '') {
            return false;
        }

        // Per-visitor limit (session cookie).
        $key = 'public_form_' . $table;
        $now = time();
        $window = $_SESSION[$key] ?? ['started_at' => $now, 'count' => 0];
        if ($now - $window['started_at'] >= $windowSeconds) {
            $window = ['started_at' => $now, 'count' => 0];
        }
        if ($window['count'] >= $perSession) {
            Response::error('Too many submissions. Please try again in a few minutes.', 429);
        }

        // Whole-site cap, for bots that drop cookies. $table is a fixed name from our code.
        if (!in_array($table, ['inquiries', 'testimonials'], true)) {
            Response::error('Unknown form', 500);
        }
        $stmt = $db->prepare(
            'SELECT count(*) FROM ' . $table . " WHERE business_id = ? AND created_at >= now() - interval '1 hour'"
        );
        $stmt->execute([$businessId]);
        if ((int) $stmt->fetchColumn() >= $perHour) {
            Response::error('We are receiving a lot of messages right now. Please try again later or message us on Facebook.', 429);
        }

        $window['count']++;
        $_SESSION[$key] = $window;
        return true;
    }

    // Rejects form posts sent from another website's page.
    private static function checkOrigin()
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin === '') {
            return;
        }
        $originHost = parse_url($origin, PHP_URL_HOST) . (parse_url($origin, PHP_URL_PORT) ? ':' . parse_url($origin, PHP_URL_PORT) : '');
        if (strcasecmp($originHost, $_SERVER['HTTP_HOST'] ?? '') !== 0) {
            Response::error('Submissions are only accepted from this website', 403);
        }
    }

    // Trims a text field and checks its length. $required=false allows an empty value (returns null).
    public static function text($input, $field, $label, $maxLength, $required = true)
    {
        $value = trim((string) ($input[$field] ?? ''));
        if ($value === '') {
            if ($required) {
                Response::error($label . ' is required');
            }
            return null;
        }
        if (mb_strlen($value) > $maxLength) {
            Response::error($label . ' must be ' . $maxLength . ' characters or fewer');
        }
        return $value;
    }
}
