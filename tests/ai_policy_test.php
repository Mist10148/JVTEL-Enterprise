<?php

require_once __DIR__ . '/../src/AiPolicy.php';
require_once __DIR__ . '/../src/AiTools.php';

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

foreach (AiPolicy::DRAFT_TYPES as $draftType) {
    expectAi(AiPolicy::validateDraftType($draftType) === $draftType, 'Allowed draft type must be accepted');
}
expectAiException(function () { AiPolicy::validateDraftType('purchase_order'); }, 'Unknown draft type must be rejected');

expectAi(AiTools::isAllowedForRole('sales_summary', 'manager'), 'Manager may access sales summary');
expectAi(!AiTools::isAllowedForRole('sales_summary', 'cashier'), 'Cashier must not access sales summary');
expectAi(!AiTools::isAllowedForRole('unknown_tool', 'owner'), 'Unknown tools must be rejected');

$instruction = AiPolicy::draftInstruction(
    ['tone' => 'professional', 'language' => 'English', 'assistant_enabled' => true],
    'quote'
);
expectAi(strpos($instruction, 'copy-only') !== false, 'Draft instruction must be copy-only');
expectAi(strpos($instruction, 'Do not claim to send, save, approve, or create anything') !== false, 'Draft instruction must prohibit writes');

echo "AI policy tests passed\n";
