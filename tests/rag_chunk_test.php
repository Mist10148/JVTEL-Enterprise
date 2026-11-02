<?php

require_once __DIR__ . '/../src/Env.php';
require_once __DIR__ . '/../src/Rag.php';

function expect($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$short = Rag::chunk('One short approved document.');
expect(count($short) === 1, 'Short text must create one chunk');

$long = Rag::chunk(str_repeat('approved knowledge ', 200));
expect(count($long) > 1, 'Long text must create multiple chunks');
expect(implode(' ', $long) !== '', 'Chunks must contain text');

echo "RAG chunk tests passed\n";
