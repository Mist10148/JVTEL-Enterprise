<?php

require_once __DIR__ . '/../src/AiPolicy.php';
require_once __DIR__ . '/../src/AiTools.php';
require_once __DIR__ . '/../src/AiChat.php';

class FakeAiStatement
{
    private $database;
    private $query;

    public function __construct($database, $query)
    {
        $this->database = $database;
        $this->query = $query;
    }

    public function execute($parameters)
    {
        if (strpos($this->query, 'INSERT INTO settings') !== false) {
            $this->database->storedConfiguration = json_decode($parameters[1], true);
        }
    }

    public function fetch()
    {
        return ['value' => json_encode($this->database->storedConfiguration)];
    }
}

class FakeAiDatabase
{
    public $storedConfiguration;

    public function __construct($storedConfiguration)
    {
        $this->storedConfiguration = $storedConfiguration;
    }

    public function prepare($query)
    {
        return new FakeAiStatement($this, $query);
    }
}

function expectAi($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function expectAiException($callback, $message)
{
    try {
        $callback();
    } catch (InvalidArgumentException $error) {
        return;
    }
    throw new RuntimeException($message);
}

expectAi(AiPolicy::validateMode('chat') === 'chat', 'Chat mode must be accepted');
expectAi(AiPolicy::validateMode('draft') === 'draft', 'Draft mode must be accepted');
expectAiException(function () { AiPolicy::validateMode('write'); }, 'Write mode must be rejected');
expectAi(AiPolicy::remembersConversation('chat'), 'Chat mode must retain conversation history');
expectAi(!AiPolicy::remembersConversation('draft'), 'Draft mode must not retain conversation history');

foreach (AiPolicy::DRAFT_TYPES as $draftType) {
    expectAi(AiPolicy::validateDraftType($draftType) === $draftType, 'Allowed draft type must be accepted');
}
expectAiException(function () { AiPolicy::validateDraftType('purchase_order'); }, 'Unknown draft type must be rejected');

expectAi(AiTools::isAllowedForRole('sales_summary', 'manager'), 'Manager may access sales summary');
expectAi(!AiTools::isAllowedForRole('sales_summary', 'cashier'), 'Cashier must not access sales summary');
expectAi(!AiTools::isAllowedForRole('unknown_tool', 'owner'), 'Unknown tools must be rejected');

$fakeDatabase = new FakeAiDatabase([
    'chatbot_enabled' => true,
    'assistant_enabled' => true,
    'tone' => 'friendly',
    'language' => 'English/Taglish',
]);
$updated = AiPolicy::updateConfiguration($fakeDatabase, 1, ['tone' => 'professional']);
expectAi($updated['tone'] === 'professional', 'Allowed tone updates must be accepted');
expectAi($fakeDatabase->storedConfiguration['chatbot_enabled'] === true, 'Unrelated AI settings must be preserved');
expectAiException(
    function () use ($fakeDatabase) { AiPolicy::updateConfiguration($fakeDatabase, 1, ['assistant_enabled' => 'yes']); },
    'Invalid assistant enablement must be rejected'
);
expectAiException(
    function () use ($fakeDatabase) { AiPolicy::updateConfiguration($fakeDatabase, 1, ['language' => 'French']); },
    'Unsupported language must be rejected'
);

$instruction = AiPolicy::draftInstruction(
    ['tone' => 'professional', 'language' => 'English', 'assistant_enabled' => true],
    'quote'
);
expectAi(strpos($instruction, 'copy-only') !== false, 'Draft instruction must be copy-only');
expectAi(strpos($instruction, 'Do not claim to send, save, approve, or create anything') !== false, 'Draft instruction must prohibit writes');

$_SESSION = [];
AiChat::addHistory('staff_chat', 'Approved chat question', 'Approved chat answer');
expectAi(count(AiChat::history('staff_chat')) === 1, 'Chat history must be stored in its dedicated channel');
expectAi(AiChat::history('staff') === [], 'Legacy mixed staff history must not be used');

echo "AI policy tests passed\n";
