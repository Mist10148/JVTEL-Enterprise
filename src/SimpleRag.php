<?php

// SimpleRag: the whole chatbot "brain" in one file.
//
// RAG means Retrieval-Augmented Generation. It works in three steps:
//   1. RETRIEVE: find the facts from our database that best match the question.
//   2. AUGMENT:  put those facts into the prompt.
//   3. GENERATE: ask Gemini to answer using ONLY those facts.
//
// A "fact" is a short sentence about the shop, e.g. a FAQ, a product or the store hours.
// Retrieval is plain keyword matching: a fact scores one point for every word of the
// question it contains. No embeddings or vector database are needed.
//
// Privacy rule: a bot can only repeat what is in its facts. The public bot is never given
// cost prices, stock counts or sales, so it cannot reveal them.

class SimpleRag
{
    // Common words that do not help find a matching fact.
    private const STOPWORDS = [
        'the', 'and', 'for', 'are', 'you', 'your', 'what', 'how', 'can', 'does', 'did', 'with',
        'have', 'has', 'this', 'that', 'there', 'about', 'from', 'any', 'much', 'many', 'please',
        'tell', 'know', 'want', 'need', 'who', 'when', 'where', 'which', 'why', 'our', 'their',
        'will', 'would', 'could', 'should', 'here', 'than', 'then', 'them', 'they',
    ];

    // ---------- Step 0: collect the facts ----------

    // Facts any website visitor may see: shop info, FAQs, services and published products.
    public static function publicFacts($db, $businessId)
    {
        $facts = [];

        $stmt = $db->prepare('SELECT name, tagline, address, phone, email, messenger_url, facebook_url, hours
                              FROM businesses WHERE id = ?');
        $stmt->execute([$businessId]);
        $shop = $stmt->fetch();
        if ($shop) {
            $facts[] = self::fact('About the shop', $shop['name'] . '. ' . $shop['tagline']);
            $facts[] = self::fact('Location', 'Address and location of the store: ' . $shop['address']);
            $facts[] = self::fact('Store hours', 'Store hours, open and closing time: ' . $shop['hours']);
            $facts[] = self::fact('Contact details', 'Contact us by phone ' . $shop['phone'] . ', email ' . $shop['email']
                . ', Messenger ' . $shop['messenger_url'] . ' or Facebook ' . $shop['facebook_url'] . '.');
        }

        $stmt = $db->prepare('SELECT question, answer FROM faqs
                              WHERE business_id = ? AND is_published = true ORDER BY sort_order, id');
        $stmt->execute([$businessId]);
        foreach ($stmt->fetchAll() as $faq) {
            $facts[] = self::fact('FAQ: ' . $faq['question'], $faq['question'] . ' ' . $faq['answer']);
        }

        $stmt = $db->prepare("SELECT name FROM categories WHERE business_id = ? AND type = 'service' ORDER BY name");
        $stmt->execute([$businessId]);
        $services = $stmt->fetchAll(PDO::FETCH_COLUMN);
        if ($services) {
            $facts[] = self::fact('Services', 'Repair services we offer: ' . implode(', ', $services) . '.');
        }

        // Only public columns are selected. Cost price and exact stock count never leave the database.
        $stmt = $db->prepare("SELECT name, brand, variant, selling_price, warranty_days,
                                     CASE WHEN stock_qty > 0 THEN 'in stock' ELSE 'out of stock' END AS availability
                              FROM products WHERE business_id = ? AND is_published = true ORDER BY name");
        $stmt->execute([$businessId]);
        foreach ($stmt->fetchAll() as $product) {
            $facts[] = self::fact('Product: ' . $product['name'], self::describeProduct($product)
                . ' Availability: ' . $product['availability'] . '.');
        }

        return $facts;
    }

    // Facts for signed-in staff: everything public, plus stock counts and today's sales.
    // Each extra fact matches what that role can already see on its own screens.
    public static function staffFacts($db, $businessId, $role)
    {
        $facts = self::publicFacts($db, $businessId);

        // Owners, managers and cashiers see stock counts in Inventory and POS.
        if (in_array($role, ['owner', 'manager', 'cashier'], true)) {
            $stmt = $db->prepare('SELECT sku, name, brand, variant, selling_price, warranty_days, stock_qty, reorder_point
                                  FROM products WHERE business_id = ? ORDER BY name');
            $stmt->execute([$businessId]);
            foreach ($stmt->fetchAll() as $product) {
                $low = (int) $product['stock_qty'] <= (int) $product['reorder_point'] ? ' This is low stock.' : '';
                $facts[] = self::fact('Stock: ' . $product['name'], self::describeProduct($product)
                    . ' SKU ' . $product['sku'] . '. Stock on hand: ' . (int) $product['stock_qty']
                    . ' units (reorder point ' . (int) $product['reorder_point'] . ').' . $low);
            }
        }

        // Only owners and managers see sales totals.
        if (in_array($role, ['owner', 'manager'], true)) {
            $stmt = $db->prepare("SELECT COUNT(*) AS sale_count, COALESCE(SUM(total), 0) AS sales_total
                                  FROM sales WHERE business_id = ? AND status = 'completed'
                                    AND created_at >= ?::timestamptz");
            $stmt->execute([$businessId, (new DateTimeImmutable('today'))->format(DATE_ATOM)]);
            $today = $stmt->fetch();
            $facts[] = self::fact("Today's sales", "Today's sales: " . $today['sale_count'] . ' completed sales totalling PHP '
                . number_format((float) $today['sales_total'], 2) . '.');
        }

        return $facts;
    }

    // ---------- Step 1: retrieve ----------

    // Turns text into a list of useful lowercase words.
    // "What are your store HOURS?" becomes ['store', 'hour'].
    public static function words($text)
    {
        $text = strtolower((string) $text);
        $text = preg_replace('/[^a-z0-9]+/', ' ', $text);
        $words = [];
        foreach (explode(' ', $text) as $word) {
            if (strlen($word) < 3 || in_array($word, self::STOPWORDS, true)) {
                continue;
            }
            // Very simple stemming: "phones" and "phone" should match.
            if (strlen($word) > 3 && substr($word, -1) === 's') {
                $word = substr($word, 0, -1);
            }
            $words[$word] = true;
        }
        return array_keys($words);
    }

    // Returns the $topK facts that share the most words with the question.
    public static function search($question, $facts, $topK = 5)
    {
        $questionWords = self::words($question);
        $scored = [];

        foreach ($facts as $fact) {
            $factWords = self::words($fact['title'] . ' ' . $fact['text']);
            $score = count(array_intersect($questionWords, $factWords));
            if ($score > 0) {
                $scored[] = ['score' => $score] + $fact;
            }
        }

        // Highest score first.
        usort($scored, function ($a, $b) {
            return $b['score'] <=> $a['score'];
        });

        return array_slice($scored, 0, $topK);
    }

    // ---------- Step 2: augment ----------

    public static function buildPrompt($question, $matches)
    {
        $lines = [];
        foreach ($matches as $match) {
            $lines[] = '- ' . $match['text'];
        }

        return "Facts:\n" . implode("\n", $lines) . "\n\nQuestion: " . $question;
    }

    // ---------- Step 3: generate ----------

    // Returns ['answer' => text, 'sources' => [titles], 'handoff' => bool].
    // $audience is 'public' or 'staff' and only changes the wording of the instructions.
    public static function ask($question, $facts, $audience)
    {
        $matches = self::search($question, $facts);
        $sources = array_column($matches, 'title');

        // Nothing matched: do not call Gemini at all, just point to a person.
        if (!$matches) {
            return [
                'answer' => $audience === 'public'
                    ? 'Sorry, I do not have that information. Please contact JVTEL directly.'
                    : 'I could not find that in the shop data. Please check the related screen or ask your manager.',
                'sources' => [],
                'handoff' => true,
            ];
        }

        $instructions = 'You are the ' . ($audience === 'public' ? 'website chatbot' : 'staff assistant')
            . ' of JVTEL Enterprise, a gadget and repair shop. Answer the question using ONLY the facts given. '
            . 'Keep the answer short and friendly. Prices are in Philippine pesos. '
            . 'If the facts do not contain the answer, say you do not know and suggest contacting the shop. '
            . 'Never invent prices, stock or policies.';

        try {
            $answer = Gemini::generate($instructions, self::buildPrompt($question, $matches));
            return ['answer' => $answer, 'sources' => $sources, 'handoff' => false];
        } catch (Throwable $error) {
            // No API key, no internet or Gemini error: show the best matching fact instead.
            return ['answer' => $matches[0]['text'], 'sources' => [$matches[0]['title']], 'handoff' => false];
        }
    }

    // ---------- Helpers ----------

    // Simple per-browser-session limit so nobody can use up the Gemini quota.
    public static function rateLimit($name)
    {
        $max = (int) env('AI_MESSAGES_PER_WINDOW', 20);
        $seconds = (int) env('AI_WINDOW_SECONDS', 600);
        $key = 'chat_limit_' . $name;
        $now = time();
        $window = $_SESSION[$key] ?? ['started_at' => $now, 'count' => 0];

        if ($now - $window['started_at'] >= $seconds) {
            $window = ['started_at' => $now, 'count' => 0];
        }
        if ($window['count'] >= $max) {
            Response::error('Please wait a few minutes before sending another message', 429);
        }

        $window['count']++;
        $_SESSION[$key] = $window;
    }

    public static function fact($title, $text)
    {
        return ['title' => $title, 'text' => trim($text)];
    }

    // "iPhone 15 by Apple (128GB, Black, New). Price: PHP 49,990.00. Warranty: 365 days."
    private static function describeProduct($product)
    {
        $variant = json_decode((string) ($product['variant'] ?? ''), true);
        $details = is_array($variant) && $variant ? ' (' . implode(', ', $variant) . ')' : '';
        $warranty = (int) $product['warranty_days'] > 0 ? (int) $product['warranty_days'] . ' days warranty.' : 'No warranty.';

        return $product['name'] . ($product['brand'] ? ' by ' . $product['brand'] : '') . $details
            . '. Price: PHP ' . number_format((float) $product['selling_price'], 2) . '. ' . $warranty;
    }
}
