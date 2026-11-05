<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$user = Auth::requireFeature('accounting', 'view');
$db = Database::connect();
$businessId = (int) $user['business_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    getAccountingData($db, $businessId);
}

Auth::checkCsrf();
$permissionAction = $_SERVER['REQUEST_METHOD'] === 'PUT' ? 'edit' : 'create';
$user = Auth::requireFeature('accounting', $permissionAction);
$input = Response::readJson();
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    if (($input['action'] ?? '') !== 'update_account') Response::error('Unknown accounting action');
    updateAccount($db, $businessId, $user, $input);
}
if (($input['action'] ?? '') === 'create_account') {
    createAccount($db, $businessId, $user, $input);
}
if (($input['action'] ?? '') === 'journal') {
    createJournal($db, $businessId, $user, $input);
}
if (($input['action'] ?? '') === 'expense') {
    createExpense($db, $businessId, $user, $input);
}
Response::error('Unknown accounting action');

function getAccountingData($db, $businessId)
{
    $view = $_GET['view'] ?? 'accounts';
    if ($view === 'accounts') {
        $stmt = $db->prepare(
            'SELECT a.id, a.code, a.name, a.account_type, a.is_system, a.is_active,
                    COALESCE(SUM(l.debit), 0) AS total_debits,
                    COALESCE(SUM(l.credit), 0) AS total_credits
             FROM accounts a LEFT JOIN (
                 SELECT l.account_id, l.business_id, l.debit, l.credit
                 FROM journal_lines l JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
                 WHERE j.status = \'posted\'
             ) l ON l.account_id = a.id AND l.business_id = a.business_id
             WHERE a.business_id = ? GROUP BY a.id ORDER BY a.code'
        );
        $stmt->execute([$businessId]);
        Response::ok($stmt->fetchAll());
    }
    if ($view === 'ledger') {
        $accountId = validAccountingId($_GET['account_id'] ?? null);
        if ($accountId === null) {
            Response::error('Account ID is required');
        }
        [$from, $to] = accountingDateRange($_GET['from'] ?? '', $_GET['to'] ?? '');
        $stmt = $db->prepare(
            'SELECT id, code, name, account_type FROM accounts WHERE id = ? AND business_id = ?'
        );
        $stmt->execute([$accountId, $businessId]);
        $account = $stmt->fetch();
        if (!$account) {
            Response::error('Account was not found', 404);
        }
        $openingQuery = $db->prepare(
            "SELECT COALESCE(SUM(l.debit - l.credit), 0)
             FROM journal_lines l JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
             WHERE l.business_id = ? AND l.account_id = ? AND j.status = 'posted' AND j.entry_date < ?::date"
        );
        $openingQuery->execute([$businessId, $accountId, $from]);
        $openingBalance = $openingQuery->fetchColumn();
        $query = $db->prepare(
            'SELECT j.id AS journal_id, j.entry_no, j.entry_date, j.memo, l.description,
                    l.debit, l.credit,
                    (?::numeric + SUM(l.debit - l.credit) OVER (ORDER BY j.entry_date, j.id, l.id)) AS running_balance
             FROM journal_lines l JOIN journal_entries j ON j.id = l.journal_id AND j.business_id = l.business_id
             WHERE l.business_id = ? AND l.account_id = ? AND j.status = \'posted\'
               AND j.entry_date >= ?::date AND j.entry_date <= ?::date
             ORDER BY j.entry_date, j.id, l.id LIMIT 1000'
        );
        $query->execute([$openingBalance, $businessId, $accountId, $from, $to]);
        Response::ok(['account' => $account, 'from' => $from, 'to' => $to, 'opening_balance' => $openingBalance, 'entries' => $query->fetchAll()]);
    }
    if ($view === 'journals') {
        [$from, $to] = accountingDateRange($_GET['from'] ?? '', $_GET['to'] ?? '');
        $stmt = $db->prepare(
            'SELECT j.id, j.entry_no, j.entry_date, j.memo, j.source_type, j.source_id,
                    j.status, j.created_at, u.name AS created_by_name,
                    COALESCE(SUM(l.debit), 0) AS debit_total
             FROM journal_entries j LEFT JOIN journal_lines l ON l.journal_id = j.id AND l.business_id = j.business_id
             LEFT JOIN users u ON u.id = j.created_by AND u.business_id = j.business_id
             WHERE j.business_id = ? AND j.status = \'posted\' AND j.entry_date BETWEEN ?::date AND ?::date
             GROUP BY j.id, u.name ORDER BY j.entry_date DESC, j.id DESC LIMIT 500'
        );
        $stmt->execute([$businessId, $from, $to]);
        Response::ok(['from' => $from, 'to' => $to, 'journals' => $stmt->fetchAll()]);
    }
    if ($view === 'expenses') {
        [$from, $to] = accountingDateRange($_GET['from'] ?? '', $_GET['to'] ?? '');
        $stmt = $db->prepare(
            'SELECT e.id, e.expense_no, e.expense_date, e.description, e.amount, e.receipt_url,
                    a.code AS expense_account_code, a.name AS expense_account_name,
                    p.code AS payment_account_code, p.name AS payment_account_name,
                    u.name AS created_by_name
             FROM expenses e JOIN accounts a ON a.id = e.account_id AND a.business_id = e.business_id
             JOIN accounts p ON p.id = e.payment_account_id AND p.business_id = e.business_id
             LEFT JOIN users u ON u.id = e.created_by AND u.business_id = e.business_id
             WHERE e.business_id = ? AND e.expense_date BETWEEN ?::date AND ?::date
             ORDER BY e.expense_date DESC, e.id DESC LIMIT 500'
        );
        $stmt->execute([$businessId, $from, $to]);
        Response::ok(['from' => $from, 'to' => $to, 'expenses' => $stmt->fetchAll()]);
    }
    Response::error('Unknown accounting view');
}

function createAccount($db, $businessId, $user, $input)
{
    $code = trim((string) ($input['code'] ?? ''));
    $name = trim((string) ($input['name'] ?? ''));
    $type = (string) ($input['account_type'] ?? '');
    if ($code === '' || strlen($code) > 30 || !preg_match('/^[A-Za-z0-9._-]+$/', $code)) {
        Response::error('Account code is required and may contain letters, numbers, dots, dashes, or underscores');
    }
    if ($name === '' || strlen($name) > 120) {
        Response::error('Account name is required and must be under 120 characters');
    }
    if (!in_array($type, ['asset', 'liability', 'equity', 'revenue', 'expense'], true)) {
        Response::error('Choose a valid account type');
    }
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO accounts (business_id, code, name, account_type)
             VALUES (?, ?, ?, ?) RETURNING id, code, name, account_type, is_active'
        );
        $stmt->execute([$businessId, $code, $name, $type]);
        $account = $stmt->fetch();
        Audit::record($db, $businessId, $user['id'], 'account_created', 'accounts', $account['id'], null, $account);
        $db->commit();
        Response::ok($account, 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function updateAccount($db, $businessId, $user, $input)
{
    $id = validAccountingId($input['id'] ?? null);
    $name = trim((string) ($input['name'] ?? ''));
    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
        : null;
    if ($id === null || ($name === '' && $isActive === null) || strlen($name) > 120 || $isActive === null && array_key_exists('is_active', $input)) {
        Response::error('Provide an account ID and a valid name or active state');
    }
    $db->beginTransaction();
    try {
        $stmt = $db->prepare('SELECT id, code, name, account_type, is_system, is_active FROM accounts WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$id, $businessId]);
        $old = $stmt->fetch();
        if (!$old) {
            $db->rollBack();
            Response::error('Account was not found', 404);
        }
        $newName = $name !== '' ? $name : $old['name'];
        $active = $isActive ?? Auth::boolValue($old['is_active']);
        // Checkout and repair release post to the standard accounts; deactivating one
        // would make every sale fail.
        if (!$active && Auth::boolValue($old['is_system'])) {
            $db->rollBack();
            Response::error('Standard system accounts cannot be deactivated');
        }
        $update = $db->prepare('UPDATE accounts SET name = ?, is_active = ? WHERE id = ? AND business_id = ?');
        $update->execute([$newName, Database::bool($active), $id, $businessId]);
        Audit::record($db, $businessId, $user['id'], 'account_updated', 'accounts', $id, $old, [
            'code' => $old['code'], 'name' => $newName, 'account_type' => $old['account_type'],
            'is_active' => $active,
        ]);
        $db->commit();
        Response::ok(['id' => $id, 'name' => $newName, 'is_active' => $active]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function createJournal($db, $businessId, $user, $input)
{
    $memo = trim((string) ($input['memo'] ?? ''));
    $date = validAccountingDate($input['entry_date'] ?? date('Y-m-d'));
    $lines = $input['lines'] ?? null;
    if ($memo === '' || strlen($memo) > 500) {
        Response::error('Journal memo is required and must be under 500 characters');
    }
    if (!is_array($lines) || count($lines) < 2 || count($lines) > 100) {
        Response::error('A journal entry needs between 2 and 100 lines');
    }

    $debitTotal = 0;
    $creditTotal = 0;
    foreach ($lines as $line) {
        $accountId = validAccountingId($line['account_id'] ?? null);
        if ($accountId === null) {
            Response::error('Each journal line needs a valid account');
        }
        $debit = accountingCents($line['debit'] ?? 0);
        $credit = accountingCents($line['credit'] ?? 0);
        if (($debit === 0) === ($credit === 0)) {
            Response::error('Each journal line must have either a debit or a credit');
        }
        $debitTotal += $debit;
        $creditTotal += $credit;
        $cleanLines[] = [
            'account_id' => $accountId, 'debit' => $debit, 'credit' => $credit,
            'description' => trim((string) ($line['description'] ?? '')),
        ];
    }
    if ($debitTotal <= 0 || $debitTotal !== $creditTotal) {
        Response::error('Debits and credits must be equal and greater than zero');
    }

    $db->beginTransaction();
    try {
        $accountIds = array_values(array_unique(array_column($cleanLines, 'account_id')));
        $placeholders = implode(',', array_fill(0, count($accountIds), '?'));
        $accounts = $db->prepare('SELECT id FROM accounts WHERE business_id = ? AND is_active = true AND id IN (' . $placeholders . ') FOR SHARE');
        $accounts->execute(array_merge([$businessId], $accountIds));
        if (count($accounts->fetchAll()) !== count($accountIds)) {
            $db->rollBack();
            Response::error('A journal account is inactive or belongs to another business');
        }

        $entryNo = 'JRN-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $entry = $db->prepare(
            'INSERT INTO journal_entries (business_id, entry_no, entry_date, memo, created_by)
             VALUES (?, ?, ?, ?, ?) RETURNING id, entry_no'
        );
        $entry->execute([$businessId, $entryNo, $date, $memo, $user['id']]);
        $journal = $entry->fetch();
        $insert = $db->prepare(
            'INSERT INTO journal_lines (business_id, journal_id, account_id, description, debit, credit)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        foreach ($cleanLines as $line) {
            $insert->execute([
                $businessId, $journal['id'], $line['account_id'], $line['description'] ?: null,
                centsToAmount($line['debit']), centsToAmount($line['credit']),
            ]);
        }
        Audit::record($db, $businessId, $user['id'], 'journal_posted', 'journal_entries', $journal['id'], null, [
            'entry_no' => $journal['entry_no'], 'entry_date' => $date, 'memo' => $memo,
            'debit_total' => centsToAmount($debitTotal), 'line_count' => count($cleanLines),
        ]);
        $db->commit();
        Response::ok(['id' => $journal['id'], 'entry_no' => $journal['entry_no'], 'debit_total' => centsToAmount($debitTotal)], 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function createExpense($db, $businessId, $user, $input)
{
    $description = trim((string) ($input['description'] ?? ''));
    $amount = accountingCents($input['amount'] ?? null);
    $expenseAccount = validAccountingId($input['account_id'] ?? null);
    $paymentAccount = validAccountingId($input['payment_account_id'] ?? null);
    $expenseDate = validAccountingDate($input['expense_date'] ?? date('Y-m-d'));
    $receiptUrl = trim((string) ($input['receipt_url'] ?? ''));
    if ($description === '' || strlen($description) > 500 || $amount <= 0 || $expenseAccount === null || $paymentAccount === null) {
        Response::error('Description, positive amount, expense account, and payment account are required');
    }
    if ($receiptUrl !== '' && (!filter_var($receiptUrl, FILTER_VALIDATE_URL) || strtolower((string) parse_url($receiptUrl, PHP_URL_SCHEME)) !== 'https' || strlen($receiptUrl) > 1000)) {
        Response::error('Receipt URL must be a valid HTTPS URL');
    }

    $db->beginTransaction();
    try {
        $accounts = $db->prepare('SELECT id, account_type FROM accounts WHERE business_id = ? AND is_active = true AND id IN (?, ?) FOR SHARE');
        $accounts->execute([$businessId, $expenseAccount, $paymentAccount]);
        $accountRows = $accounts->fetchAll();
        if (count($accountRows) !== count(array_unique([$expenseAccount, $paymentAccount]))) {
            $db->rollBack();
            Response::error('An expense account is inactive or belongs to another business');
        }
        $types = [];
        foreach ($accountRows as $row) {
            $types[(int) $row['id']] = $row['account_type'];
        }
        if ($types[$expenseAccount] !== 'expense' || $types[$paymentAccount] !== 'asset') {
            $db->rollBack();
            Response::error('Choose an expense account and a cash, e-wallet, or bank account');
        }

        $no = 'EXP-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $expense = $db->prepare(
            'INSERT INTO expenses (business_id, expense_no, account_id, payment_account_id, amount,
                                  expense_date, description, receipt_url, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, expense_no'
        );
        $expense->execute([$businessId, $no, $expenseAccount, $paymentAccount, centsToAmount($amount), $expenseDate, $description, $receiptUrl ?: null, $user['id']]);
        $expenseRow = $expense->fetch();

        $entryNo = 'JRN-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $entry = $db->prepare(
            "INSERT INTO journal_entries (business_id, entry_no, entry_date, memo, source_type, source_id, created_by)
             VALUES (?, ?, ?, ?, 'expense', ?, ?) RETURNING id, entry_no"
        );
        $entry->execute([$businessId, $entryNo, $expenseDate, $description, $expenseRow['id'], $user['id']]);
        $journal = $entry->fetch();
        $line = $db->prepare(
            'INSERT INTO journal_lines (business_id, journal_id, account_id, description, debit, credit)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $line->execute([$businessId, $journal['id'], $expenseAccount, $description, centsToAmount($amount), '0.00']);
        $line->execute([$businessId, $journal['id'], $paymentAccount, $description, '0.00', centsToAmount($amount)]);
        $link = $db->prepare('UPDATE expenses SET journal_id = ? WHERE id = ? AND business_id = ?');
        $link->execute([$journal['id'], $expenseRow['id'], $businessId]);
        Audit::record($db, $businessId, $user['id'], 'expense_recorded', 'expenses', $expenseRow['id'], null, [
            'expense_no' => $expenseRow['expense_no'], 'amount' => centsToAmount($amount),
            'account_id' => $expenseAccount, 'payment_account_id' => $paymentAccount,
        ]);
        $db->commit();
        Response::ok(['id' => $expenseRow['id'], 'expense_no' => $expenseRow['expense_no'], 'journal_id' => $journal['id']], 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function accountingDateRange($from, $to)
{
    $from = $from === '' ? date('Y-m-01') : validAccountingDate($from);
    $to = $to === '' ? date('Y-m-d') : validAccountingDate($to);
    if ($from > $to) {
        Response::error('Start date must be on or before end date');
    }
    return [$from, $to];
}

function validAccountingDate($value)
{
    $date = DateTime::createFromFormat('!Y-m-d', (string) $value);
    if (!$date || $date->format('Y-m-d') !== $value) {
        Response::error('Date must use YYYY-MM-DD format');
    }
    return $date->format('Y-m-d');
}

function validAccountingId($value)
{
    return filter_var($value, FILTER_VALIDATE_INT) && (int) $value > 0 ? (int) $value : null;
}

function accountingCents($value)
{
    if (!is_scalar($value) || !preg_match('/^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$/', (string) $value)) {
        Response::error('Amounts must be positive numbers with up to two decimal places');
    }
    $parts = explode('.', (string) $value, 2);
    return ((int) $parts[0] * 100) + (int) str_pad($parts[1] ?? '0', 2, '0');
}

function centsToAmount($cents)
{
    return number_format($cents / 100, 2, '.', '');
}
