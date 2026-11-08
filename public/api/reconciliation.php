<?php

require_once __DIR__ . '/../../src/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'];
Response::allowMethods(['GET', 'POST']);
$user = Auth::requireFeature('accounting', $method === 'GET' ? 'view' : 'edit');
$db = Database::connect();
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    getReconciliationData($db, $businessId);
}

Auth::checkCsrf();
$input = Response::readJson();
$action = $input['action'] ?? '';
if ($action === 'import') {
    importStatement($db, $businessId, $user, $input);
}
if ($action === 'match') {
    matchStatementLine($db, $businessId, $user, $input);
}
if ($action === 'unmatch') {
    unmatchStatementLine($db, $businessId, $user, $input);
}
Response::error('Unknown reconciliation action');

function getReconciliationData($db, $businessId)
{
    $view = $_GET['view'] ?? '';
    if ($view === 'accounts') {
        $stmt = $db->prepare(
            "SELECT id, code, name FROM accounts
             WHERE business_id = ? AND account_type = 'asset' AND is_active = true
               AND (code LIKE '10%' OR lower(name) ~ '(cash|bank|e-wallet|wallet|gcash|maya)')
             ORDER BY code, name"
        );
        $stmt->execute([$businessId]);
        Response::ok($stmt->fetchAll());
    }

    if ($view === 'imports') {
        $stmt = $db->prepare(
            'SELECT i.id, i.account_id, a.code AS account_code, a.name AS account_name,
                    i.source_name, i.row_count, i.imported_at,
                    count(l.id) FILTER (WHERE l.matched_journal_line_id IS NOT NULL) AS matched_count
             FROM reconciliation_imports i
             JOIN accounts a ON a.id = i.account_id AND a.business_id = i.business_id
             JOIN reconciliation_lines l ON l.import_id = i.id AND l.business_id = i.business_id
             WHERE i.business_id = ?
             GROUP BY i.id, a.code, a.name
             ORDER BY i.imported_at DESC, i.id DESC LIMIT 100'
        );
        $stmt->execute([$businessId]);
        Response::ok($stmt->fetchAll());
    }

    if ($view === 'lines') {
        $importId = reconciliationId($_GET['import_id'] ?? null);
        if ($importId === null) Response::error('Choose a valid statement import');
        $stmt = $db->prepare(
            'SELECT l.id, l.row_number, l.transaction_date, l.description, l.reference, l.amount,
                    l.matched_journal_line_id, l.matched_at,
                    j.entry_no AS matched_entry_no, j.memo AS matched_memo, j.entry_date AS matched_entry_date
             FROM reconciliation_lines l
             JOIN reconciliation_imports i ON i.id = l.import_id AND i.business_id = l.business_id
             LEFT JOIN journal_lines jl ON jl.id = l.matched_journal_line_id
             LEFT JOIN journal_entries j ON j.id = jl.journal_id AND j.business_id = jl.business_id
             WHERE l.business_id = ? AND l.import_id = ?
             ORDER BY l.row_number LIMIT 500'
        );
        $stmt->execute([$businessId, $importId]);
        Response::ok($stmt->fetchAll());
    }

    if ($view === 'candidates') {
        $lineId = reconciliationId($_GET['line_id'] ?? null);
        if ($lineId === null) Response::error('Choose a valid statement row');
        $statement = $db->prepare(
            'SELECT l.transaction_date, l.amount, i.account_id
             FROM reconciliation_lines l
             JOIN reconciliation_imports i ON i.id = l.import_id AND i.business_id = l.business_id
             WHERE l.id = ? AND l.business_id = ? AND l.matched_journal_line_id IS NULL'
        );
        $statement->execute([$lineId, $businessId]);
        $line = $statement->fetch();
        if (!$line) Response::error('Unmatched statement row was not found', 404);

        $stmt = $db->prepare(
            "SELECT jl.id AS journal_line_id, j.entry_date, j.entry_no, j.memo,
                    jl.description, (jl.debit - jl.credit) AS amount
             FROM journal_lines jl
             JOIN journal_entries j ON j.id = jl.journal_id AND j.business_id = jl.business_id
             WHERE jl.business_id = ? AND jl.account_id = ? AND j.status = 'posted'
               AND jl.debit - jl.credit = ?::numeric
               AND j.entry_date BETWEEN (?::date - interval '7 days')::date
                                    AND (?::date + interval '7 days')::date
               AND NOT EXISTS (
                   SELECT 1 FROM reconciliation_lines matched
                   WHERE matched.matched_journal_line_id = jl.id
               )
             ORDER BY abs(j.entry_date - ?::date), j.entry_date, j.id LIMIT 50"
        );
        $stmt->execute([
            $businessId,
            $line['account_id'],
            $line['amount'],
            $line['transaction_date'],
            $line['transaction_date'],
            $line['transaction_date'],
        ]);
        Response::ok($stmt->fetchAll());
    }

    Response::error('Unknown reconciliation view');
}

function importStatement($db, $businessId, $user, $input)
{
    $accountId = reconciliationId($input['account_id'] ?? null);
    $filename = trim((string) ($input['filename'] ?? 'statement.csv'));
    $rows = $input['rows'] ?? null;
    if ($accountId === null || !is_array($rows) || count($rows) < 1 || count($rows) > 500) {
        Response::error('Choose a cash, bank, or e-wallet account and provide 1 to 500 statement rows');
    }
    if (strlen($filename) > 180 || preg_match('/[\r\n]/', $filename)) {
        Response::error('The statement filename is invalid');
    }

    $account = $db->prepare(
        "SELECT id FROM accounts WHERE id = ? AND business_id = ? AND account_type = 'asset'
           AND is_active = true AND (code LIKE '10%' OR lower(name) ~ '(cash|bank|e-wallet|wallet|gcash|maya)')"
    );
    $account->execute([$accountId, $businessId]);
    if (!$account->fetchColumn()) Response::error('Choose an active cash, bank, or e-wallet account');

    $cleanRows = [];
    foreach ($rows as $index => $row) {
        $rowNumber = $index + 1;
        if (!is_array($row)) Response::error("Statement row $rowNumber is invalid");
        $date = validStatementDate($row['date'] ?? '');
        $description = trim((string) ($row['description'] ?? ''));
        $reference = trim((string) ($row['reference'] ?? ''));
        $amountText = trim((string) ($row['amount'] ?? ''));
        if ($date === null || $description === '' || strlen($description) > 500
            || strlen($reference) > 120 || !preg_match('/^[+-]?\d{1,10}(?:\.\d{1,2})?$/', $amountText)
            || (float) $amountText === 0.0) {
            Response::error("Statement row $rowNumber needs an ISO date, description, and non-zero amount with up to 2 decimals");
        }
        $cleanRows[] = [$rowNumber, $date, $description, $reference ?: null, number_format((float) $amountText, 2, '.', '')];
    }

    $db->beginTransaction();
    try {
        $insertImport = $db->prepare(
            'INSERT INTO reconciliation_imports (business_id, account_id, source_name, row_count, imported_by)
             VALUES (?, ?, ?, ?, ?) RETURNING id'
        );
        $insertImport->execute([$businessId, $accountId, basename($filename), count($cleanRows), $user['id']]);
        $importId = (int) $insertImport->fetchColumn();
        $insertLine = $db->prepare(
            'INSERT INTO reconciliation_lines
                (business_id, import_id, row_number, transaction_date, description, reference, amount)
             VALUES (?, ?, ?, ?::date, ?, ?, ?::numeric)'
        );
        foreach ($cleanRows as $row) {
            $insertLine->execute(array_merge([$businessId, $importId], $row));
        }
        Audit::record($db, $businessId, $user['id'], 'statement_imported', 'reconciliation_imports', $importId, null, [
            'account_id' => $accountId,
            'source_name' => basename($filename),
            'row_count' => count($cleanRows),
        ]);
        $db->commit();
        Response::ok(['id' => $importId, 'row_count' => count($cleanRows)], 201);
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
}

function matchStatementLine($db, $businessId, $user, $input)
{
    $lineId = reconciliationId($input['line_id'] ?? null);
    $journalLineId = reconciliationId($input['journal_line_id'] ?? null);
    if ($lineId === null || $journalLineId === null) Response::error('Choose a statement row and ledger entry');

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'SELECT l.id, l.transaction_date, l.amount, i.account_id
             FROM reconciliation_lines l
             JOIN reconciliation_imports i ON i.id = l.import_id AND i.business_id = l.business_id
             WHERE l.id = ? AND l.business_id = ? AND l.matched_journal_line_id IS NULL FOR UPDATE OF l'
        );
        $stmt->execute([$lineId, $businessId]);
        $line = $stmt->fetch();
        if (!$line) Response::error('Unmatched statement row was not found', 404);

        $candidate = $db->prepare(
            "SELECT jl.id
             FROM journal_lines jl
             JOIN journal_entries j ON j.id = jl.journal_id AND j.business_id = jl.business_id
             WHERE jl.id = ? AND jl.business_id = ? AND jl.account_id = ? AND j.status = 'posted'
               AND jl.debit - jl.credit = ?::numeric
               AND j.entry_date BETWEEN (?::date - interval '7 days')::date
                                    AND (?::date + interval '7 days')::date
               AND NOT EXISTS (SELECT 1 FROM reconciliation_lines x WHERE x.matched_journal_line_id = jl.id)
             FOR SHARE OF jl, j"
        );
        $candidate->execute([
            $journalLineId, $businessId, $line['account_id'], $line['amount'],
            $line['transaction_date'], $line['transaction_date'],
        ]);
        if (!$candidate->fetchColumn()) {
            Response::error('That ledger entry does not match this account, amount, date range, or may already be matched');
        }

        $update = $db->prepare(
            'UPDATE reconciliation_lines SET matched_journal_line_id = ?, matched_by = ?, matched_at = now()
             WHERE id = ? AND business_id = ?'
        );
        $update->execute([$journalLineId, $user['id'], $lineId, $businessId]);
        Audit::record($db, $businessId, $user['id'], 'statement_line_matched', 'reconciliation_lines', $lineId, null, [
            'journal_line_id' => $journalLineId,
        ]);
        $db->commit();
        Response::ok(['matched' => true]);
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
}

function unmatchStatementLine($db, $businessId, $user, $input)
{
    $lineId = reconciliationId($input['line_id'] ?? null);
    if ($lineId === null) Response::error('Choose a valid statement row');
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'SELECT id, matched_journal_line_id FROM reconciliation_lines
             WHERE id = ? AND business_id = ? FOR UPDATE'
        );
        $stmt->execute([$lineId, $businessId]);
        $line = $stmt->fetch();
        if (!$line || $line['matched_journal_line_id'] === null) {
            Response::error('Matched statement row was not found', 404);
        }
        $oldJournalLineId = (int) $line['matched_journal_line_id'];
        $update = $db->prepare(
            'UPDATE reconciliation_lines
             SET matched_journal_line_id = null, matched_by = null, matched_at = null
             WHERE id = ? AND business_id = ?'
        );
        $update->execute([$lineId, $businessId]);
        Audit::record(
            $db,
            $businessId,
            $user['id'],
            'statement_line_unmatched',
            'reconciliation_lines',
            $lineId,
            ['journal_line_id' => $oldJournalLineId],
            null
        );
        $db->commit();
        Response::ok(['matched' => false]);
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
}

function reconciliationId($value)
{
    $id = filter_var($value, FILTER_VALIDATE_INT);
    return $id !== false && $id > 0 ? (int) $id : null;
}

function validStatementDate($value)
{
    $date = DateTime::createFromFormat('!Y-m-d', (string) $value);
    if (!$date || $date->format('Y-m-d') !== $value) return null;
    return $date->format('Y-m-d');
}
