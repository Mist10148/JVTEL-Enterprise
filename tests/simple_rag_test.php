<?php

// Tests for src/SimpleRag.php. No database or Gemini key needed: run `php tests/simple_rag_test.php`.

require_once __DIR__ . '/../src/Env.php';
require_once __DIR__ . '/../src/Gemini.php';
require_once __DIR__ . '/../src/SimpleRag.php';

function expect($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

// A fake database that returns sample rows and remembers every SQL query it was given.
class FakeStatement
{
    public function __construct(private array $rows) {}
    public function execute($values = []) { return true; }
    public function fetch() { return $this->rows[0] ?? false; }
    public function fetchAll($mode = null)
    {
        return $mode === PDO::FETCH_COLUMN ? array_map('current', $this->rows) : $this->rows;
    }
}

class FakeDb
{
    public array $queries = [];
    public function prepare($sql)
    {
        $this->queries[] = $sql;
        if (str_contains($sql, 'FROM businesses')) {
            return new FakeStatement([[
                'name' => 'JVTEL Enterprise', 'tagline' => 'Gadgets and repairs', 'address' => 'Marymart Mall, Iloilo City',
                'phone' => '0916-000-0000', 'email' => 'shop@example.com', 'messenger_url' => '', 'facebook_url' => '',
                'hours' => 'Monday to Sunday, 9:00 AM to 6:00 PM',
            ]]);
        }
        if (str_contains($sql, 'FROM faqs')) {
            return new FakeStatement([['question' => 'What payment methods do you accept?', 'answer' => 'Cash, GCash and card.']]);
        }
        if (str_contains($sql, 'FROM categories')) {
            return new FakeStatement([['name' => 'Phone repair']]);
        }
        // Even if a cost price sneaks into the row, it must not appear in the fact text.
        return new FakeStatement([[
            'name' => 'iPhone 15', 'brand' => 'Apple', 'variant' => '{"storage":"128GB"}', 'selling_price' => '49990.00',
            'warranty_days' => 365, 'availability' => 'in stock', 'cost_price' => '46000.00',
        ]]);
    }
}

// words(): lowercase, no punctuation, no stopwords, simple plural stemming.
expect(SimpleRag::words('What are your store HOURS?') === ['store', 'hour'], 'words() should keep only useful words');

// Public facts come from the database without private fields.
$db = new FakeDb();
$facts = SimpleRag::publicFacts($db, 1);
$productSql = end($db->queries);
expect(!str_contains($productSql, 'cost_price') && !str_contains($productSql, 'reorder_point'), 'Public product query must not select private columns');
foreach ($facts as $fact) {
    expect(!str_contains($fact['text'], '46000') && !str_contains(strtolower($fact['text']), 'cost'), 'Public facts must not mention cost');
}

// search(): the best matching fact comes first; unrelated questions match nothing.
expect(SimpleRag::search('What time do you open?', $facts)[0]['title'] === 'Store hours', 'Hours question should find store hours');
expect(SimpleRag::search('How much is the iPhone 15?', $facts)[0]['title'] === 'Product: iPhone 15', 'Product question should find the product');
expect(SimpleRag::search('Do you take GCash?', $facts)[0]['title'] === 'FAQ: What payment methods do you accept?', 'Payment question should find the FAQ');
expect(SimpleRag::search('Who won the world cup?', $facts) === [], 'Unrelated question should match nothing');

// buildPrompt(): the facts and the question both go into the prompt.
$prompt = SimpleRag::buildPrompt('How much is the iPhone 15?', SimpleRag::search('How much is the iPhone 15?', $facts));
expect(str_contains($prompt, '49,990.00') && str_contains($prompt, 'Question: How much is the iPhone 15?'), 'Prompt should hold facts and question');

// ask(): with no Gemini key it falls back to the best fact; with no match it hands off to a person.
$answer = SimpleRag::ask('What time do you open?', $facts, 'public');
expect(str_contains($answer['answer'], '9:00 AM') && !$answer['handoff'], 'Without Gemini, the best fact should be shown');
$answer = SimpleRag::ask('Who won the world cup?', $facts, 'public');
expect($answer['handoff'] && $answer['sources'] === [], 'Unknown questions should hand off to the shop');

echo "SimpleRag tests passed\n";
