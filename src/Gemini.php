<?php

class Gemini
{
    public static function embed($text)
    {
        $model = env('GEMINI_EMBEDDING_MODEL', 'gemini-embedding-001');
        $result = self::request("models/$model:embedContent", [
            'content' => ['parts' => [['text' => $text]]],
            'outputDimensionality' => (int) env('RAG_EMBEDDING_DIMENSIONS', 768),
        ]);

        $values = $result['embedding']['values'] ?? null;
        if (!is_array($values) || count($values) !== (int) env('RAG_EMBEDDING_DIMENSIONS', 768)) {
            throw new RuntimeException('Gemini returned an invalid embedding');
        }

        return $values;
    }

    public static function classifyStaffRequest($message)
    {
        $instruction = 'Classify an ERP request. Return JSON only with tool and query. '
            . 'tool must be one of none, stock_status, sales_summary, business_settings. '
            . 'Use none for writing, deleting, unknown, or unsafe requests.';

        $result = self::generateJson($instruction, $message, []);
        $allowed = ['none', 'stock_status', 'sales_summary', 'business_settings'];
        $tool = $result['tool'] ?? 'none';

        if (!in_array($tool, $allowed, true)) {
            $tool = 'none';
        }

        return [
            'tool' => $tool,
            'query' => trim((string) ($result['query'] ?? '')),
        ];
    }

    public static function answer($systemInstruction, $message, $history, $sources, $toolResult = null)
    {
        $context = [
            'history' => $history,
            'sources' => $sources,
            'tool_result' => $toolResult,
        ];
        $result = self::generateJson($systemInstruction, $message, $context);
        $answer = trim((string) ($result['answer'] ?? ''));

        if ($answer === '') {
            throw new RuntimeException('Gemini returned an empty answer');
        }

        return $answer;
    }

    private static function generateJson($systemInstruction, $message, $context)
    {
        $prompt = "User message:\n$message\n\nTrusted application context:\n"
            . json_encode($context, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $result = self::request('models/' . env('GEMINI_MODEL', 'gemini-2.5-flash') . ':generateContent', [
            'systemInstruction' => ['parts' => [['text' => $systemInstruction]]],
            'contents' => [['role' => 'user', 'parts' => [['text' => $prompt]]]],
            'generationConfig' => [
                'temperature' => (float) env('GEMINI_TEMPERATURE', 0.4),
                'maxOutputTokens' => (int) env('GEMINI_MAX_OUTPUT_TOKENS', 1024),
                'responseMimeType' => 'application/json',
            ],
        ]);

        $text = $result['candidates'][0]['content']['parts'][0]['text'] ?? '';
        $decoded = json_decode($text, true);

        if (!is_array($decoded)) {
            throw new RuntimeException('Gemini did not return valid JSON');
        }

        return $decoded;
    }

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
