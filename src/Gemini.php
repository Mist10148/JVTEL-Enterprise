<?php

// Minimal Google Gemini client: one call that sends a prompt and returns text.
// The API key stays on the server (GEMINI_API_KEY in .env) and is never sent to the browser.
class Gemini
{
    // Sends instructions + prompt to Gemini and returns its plain-text answer.
    public static function generate($instructions, $prompt)
    {
        $result = self::request('models/' . env('GEMINI_MODEL', 'gemini-2.5-flash') . ':generateContent', [
            'systemInstruction' => ['parts' => [['text' => $instructions]]],
            'contents' => [['role' => 'user', 'parts' => [['text' => $prompt]]]],
            'generationConfig' => [
                'temperature' => (float) env('GEMINI_TEMPERATURE', 0.4),
                'maxOutputTokens' => (int) env('GEMINI_MAX_OUTPUT_TOKENS', 1024),
            ],
        ]);

        $answer = trim((string) ($result['candidates'][0]['content']['parts'][0]['text'] ?? ''));
        if ($answer === '') {
            throw new RuntimeException('Gemini returned an empty answer');
        }

        return $answer;
    }

    private static function request($path, $body)
    {
        $apiKey = env('GEMINI_API_KEY');
        if (!$apiKey) {
            throw new RuntimeException('Gemini is not configured');
        }

        $url = 'https://generativelanguage.googleapis.com/v1beta/' . $path . '?key=' . rawurlencode($apiKey);
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($body),
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => (int) env('GEMINI_TIMEOUT_SECONDS', 30),
        ]);

        $response = curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        $error = curl_error($curl);
        curl_close($curl);

        if ($response === false || $error !== '') {
            throw new RuntimeException('Gemini request failed');
        }

        $decoded = json_decode($response, true);
        if ($status < 200 || $status >= 300 || !is_array($decoded)) {
            throw new RuntimeException('Gemini request was rejected');
        }

        return $decoded;
    }
}
