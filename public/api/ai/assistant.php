<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['POST']);

$user = Auth::requireLogin();
Auth::checkCsrf();
$input = Response::readJson();
$message = trim((string) ($input['message'] ?? ''));
if ($message === '' || mb_strlen($message) > 1000) {
    Response::error('Message must be between 1 and 1000 characters');
}

$db = Database::connect();
$businessId = (int) $user['business_id'];
AiChat::enforceRateLimit(
    $db,
    $businessId,
    'staff',
    (int) env('AI_STAFF_MESSAGES_PER_WINDOW', 60),
    (int) env('AI_STAFF_WINDOW_SECONDS', 600),
    AiChat::clientHash()
);

try {
    $mode = AiPolicy::validateMode((string) ($input['mode'] ?? 'chat'));
    $draftType = $mode === 'draft' ? AiPolicy::validateDraftType((string) ($input['draft_type'] ?? '')) : null;
    $configuration = AiPolicy::configuration($db, $businessId);
    if (!$configuration['assistant_enabled']) {
        Response::error('The staff assistant is disabled by the owner', 403);
    }

    $toolResult = null;
    $tool = null;
    $sources = [];
    if ($mode === 'draft') {
        $answer = Gemini::answer(
            AiPolicy::draftInstruction($configuration, $draftType),
            $message,
            [],
            []
        );
    } else {
        $intent = Gemini::classifyStaffRequest($message);
        $tool = $intent['tool'];
        $toolResult = AiTools::execute($db, $businessId, $user, $tool, $intent['query']);
        $sources = Rag::search($db, $businessId, $message, 'staff', $user['role']);
        $answer = Gemini::answer(
            AiPolicy::staffInstruction($configuration),
            $message,
            AiChat::history('staff_chat'),
            $sources,
            $toolResult
        );
    }
    if (AiPolicy::remembersConversation($mode)) {
        // Draft prompts can contain sensitive details and must stay copy-only.
        AiChat::addHistory('staff_chat', $message, $answer);
    }
    $requestId = AiChat::record(
        $db,
        $businessId,
        $user['id'],
        'staff',
        'answered',
        $message,
        count($sources),
        $toolResult === null ? null : $tool,
        $mode,
        $draftType
    );
    Response::ok([
        'answer' => $answer,
        'sources' => array_values(array_unique(array_column($sources, 'name'))),
        'handoff' => false,
        'request_id' => $requestId,
        'mode' => $mode,
        'draft_type' => $draftType,
        'tool' => $toolResult === null ? null : $tool,
    ]);
} catch (InvalidArgumentException $error) {
    Response::error($error->getMessage());
} catch (Throwable $error) {
    $mode = isset($mode) ? $mode : 'chat';
    $draftType = isset($draftType) ? $draftType : null;
    $requestId = AiChat::record(
        $db,
        $businessId,
        $user['id'],
        'staff',
        'fallback',
        $message,
        0,
        null,
        $mode,
        $draftType
    );
    Response::ok([
        'answer' => 'I cannot retrieve that information right now. Please use the ERP screen or ask your manager.',
        'sources' => [],
        'handoff' => true,
        'request_id' => $requestId,
        'mode' => $mode,
        'draft_type' => $draftType,
        'tool' => null,
    ]);
}
