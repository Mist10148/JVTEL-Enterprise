<?php

class PublicChat
{
    public static function contentHash($fields)
    {
        return hash('sha256', implode("\x1f", array_map('strval', $fields)));
    }

    public static function answer($message, $faqs, $products)
    {
        $fallback = ['answer' => 'I cannot answer that here. Please contact us through Messenger or the Contact page.',
            'sources' => [], 'handoff' => true];
        $message = trim($message);
        // Never echo the request or let it choose arbitrary fields or instructions.
        if (preg_match('/\b(cost|profit|margin|wholesale|supplier|customer|staff|employee|cashier|password|secret|internal|stock|inventory|quantity|how many|ignore|instruction|prompt|system|reveal|private)\b/iu', $message)) {
            return $fallback;
        }
        foreach ($faqs as $faq) {
            $fields = [$faq['question'], $faq['answer']];
            if (self::approved($fields, $faq['content_hash']) && self::sameText($message, $faq['question'])) {
                return ['answer' => $faq['answer'], 'sources' => ['FAQ: ' . $faq['question']], 'handoff' => false];
            }
        }
        foreach ($products as $product) {
            $fields = [$product['name'], $product['brand'] ?? '', $product['selling_price'], $product['warranty_days']];
            if (self::approved($fields, $product['content_hash']) && self::sameText($message, $product['name'])) {
                $answer = $product['name'];
                if ($product['brand'] !== null && $product['brand'] !== '') {
                    $answer .= ' by ' . $product['brand'];
                }
                $answer .= ', ₱' . $product['selling_price'] . '. Warranty: ' . $product['warranty_days'] . ' days.';
                return ['answer' => $answer, 'sources' => ['Published product: ' . $product['name']], 'handoff' => false];
            }
        }
        return $fallback;
    }

    private static function approved($fields, $hash)
    {
        foreach ($fields as $field) {
            if (str_contains((string) $field, "\x1f")) {
                return false;
            }
        }
        return is_string($hash) && hash_equals($hash, self::contentHash($fields));
    }

    private static function sameText($left, $right)
    {
        return mb_strtolower(trim($left)) === mb_strtolower(trim($right));
    }
}
