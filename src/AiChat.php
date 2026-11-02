<?php

class AiChat
{
    public static function enforceRateLimit($db, $businessId, $channel, $limit, $windowSeconds, $clientHash)
    {
        $key = 'ai_rate_' . $channel;
        $now = time();
        $window = $_SESSION[$key] ?? ['started_at' => $now, 'count' => 0];

        if ($now - $window['started_at'] >= $windowSeconds) {
            $window = ['started_at' => $now, 'count' => 0];
        }
        if ($window['count'] >= $limit) {
            Response::error('Please wait a few minutes before sending another message', 429);
        }

        if ($channel === 'public') {
            $stmt = $db->prepare(
                "SELECT count(*) FROM ai_audit_events
                 WHERE business_id = ? AND channel = 'public' AND client_hash = ?
                   AND created_at >= now() - interval '1 hour'"
            );
            $stmt->execute([$businessId, $clientHash]);
            if ((int) $stmt->fetchColumn() >= 60) {
                Response::error('Please wait before sending another message', 429);
            }
        }

        $window['count']++;
        $_SESSION[$key] = $window;
    }

    public static function history($channel)
    {
        return $_SESSION['ai_history_' . $channel] ?? [];
    }

    public static function addHistory($channel, $message, $answer)
    {
        $key = 'ai_history_' . $channel;
        $history = self::history($channel);
        $history[] = ['user' => $message, 'assistant' => $answer];
        $_SESSION[$key] = array_slice($history, -10);
    }

    public static function record(
        $db,
        $businessId,
        $userId,
        $channel,
        $outcome,
        $message,
        $sourceCount,
        $tool = null,
        $requestMode = 'chat',
        $draftType = null
    )
    {
        $requestId = self::uuid();
        $clientHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . env('SESSION_NAME', 'msmease'));
        $stmt = $db->prepare(
            'INSERT INTO ai_audit_events
                (business_id, user_id, channel, outcome, request_id, prompt_hash, client_hash, retrieval_count, tool_name, request_mode, draft_type)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $businessId,
            $userId,
            $channel,
            $outcome,
            $requestId,
            hash('sha256', $message),
            $clientHash,
            $sourceCount,
            $tool,
            $requestMode,
            $draftType,
        ]);

        return $requestId;
    }

    public static function clientHash()
    {
        return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . '|' . env('SESSION_NAME', 'msmease'));
    }

    private static function uuid()
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4)
            . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
    }
}
