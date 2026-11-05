<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);

$db = Database::connect();
$businessId = businessId();
$method = $_SERVER['REQUEST_METHOD'];
$user = null;

if ($method === 'GET') {
    if (isset($_GET['job_no'])) {
        publicRepairStatus($db, $businessId, trim($_GET['job_no']));
    }

    $user = Auth::requireFeature('repairs', 'view');
    if (($_GET['view'] ?? '') === 'parts') {
        listRepairParts($db, $businessId, $user);
    }
    if (($_GET['view'] ?? '') === 'technicians') {
        // Names only, so the intake form can offer a technician list without staff admin access.
        $stmt = $db->prepare("SELECT id, name FROM users WHERE business_id = ? AND role = 'technician' AND is_active = true ORDER BY name");
        $stmt->execute([$businessId]);
        Response::ok($stmt->fetchAll());
    }
    listRepairs($db, $businessId, $user);
}

if ($method === 'POST') {
    $user = Auth::requireFeature('repairs', 'create');
    Auth::checkCsrf();
    createRepair($db, $businessId, $user);
}

$input = Response::readJson();

// Taking payment is a front-counter job: cashiers may do it, technicians may not.
if (($input['action'] ?? '') === 'record_payment') {
    $user = Auth::requireFeature('repairs', 'view');
    if (!in_array($user['role'], ['owner', 'manager', 'cashier'], true)) {
        Response::error('Only the front counter can record repair payments', 403);
    }
} else {
    $user = Auth::requireFeature('repairs', 'edit');
}
Auth::checkCsrf();
updateRepair($db, $businessId, $user, $input);

// Parts used on one job. Cost is only shown to roles that may see cost.
function listRepairParts($db, $businessId, $user)
{
    $jobId = positiveIntOrNull($_GET['id'] ?? null, 'Repair ID');
    if ($jobId === null) {
        Response::error('Repair ID is required');
    }
    $job = $db->prepare('SELECT technician_id FROM repair_jobs WHERE id = ? AND business_id = ?');
    $job->execute([$jobId, $businessId]);
    $row = $job->fetch();
    if (!$row || ($user['role'] === 'technician' && (int) $row['technician_id'] !== (int) $user['id'])) {
        Response::error('Repair job was not found', 404);
    }
    $costColumn = in_array($user['role'], ['owner', 'manager', 'bookkeeper'], true) ? 'rp.unit_cost,' : '';
    $stmt = $db->prepare(
        'SELECT rp.id, rp.product_id, p.name AS product_name, rp.qty, ' . $costColumn . ' rp.unit_price, rp.created_at
         FROM repair_parts rp
         JOIN products p ON p.id = rp.product_id AND p.business_id = rp.business_id
         WHERE rp.business_id = ? AND rp.job_id = ?
         ORDER BY rp.id'
    );
    $stmt->execute([$businessId, $jobId]);
    Response::ok($stmt->fetchAll());
}

function listRepairs($db, $businessId, $user)
{
    $status = trim($_GET['status'] ?? '');
    $search = trim($_GET['q'] ?? '');
    $technicianId = trim($_GET['technician_id'] ?? '');
    $allowedStatuses = ['received', 'diagnosing', 'waiting_parts', 'repairing', 'ready', 'released', 'cancelled'];

    if ($status !== '' && !in_array($status, $allowedStatuses, true)) {
        Response::error('Unknown repair status');
    }

    $where = ['r.business_id = ?'];
    $params = [$businessId];
    if ($status !== '') {
        $where[] = 'r.status = ?::repair_status';
        $params[] = $status;
    }
    if ($search !== '') {
        $where[] = '(r.job_no ILIKE ? OR r.device ILIKE ? OR c.name ILIKE ? OR r.serial_or_imei ILIKE ?)';
        $term = '%' . $search . '%';
        array_push($params, $term, $term, $term, $term);
    }
    if ($technicianId !== '') {
        if (!ctype_digit($technicianId)) {
            Response::error('Technician ID must be a number');
        }
        $where[] = 'r.technician_id = ?';
        $params[] = (int) $technicianId;
    }
    if ($user['role'] === 'technician') {
        $where[] = 'r.technician_id = ?';
        $params[] = (int) $user['id'];
    }

    $sql = 'SELECT r.id, r.job_no, r.customer_id, c.name AS customer_name, r.device,
                   r.serial_or_imei, r.problem, r.technician_id, u.name AS technician_name,
                   r.estimate, r.approved_at, r.labor_charge, r.status, r.promised_on,
                   r.invoice_total, r.paid_amount, r.released_at, r.created_at, r.updated_at
            FROM repair_jobs r
            LEFT JOIN customers c ON c.id = r.customer_id AND c.business_id = r.business_id
            LEFT JOIN users u ON u.id = r.technician_id AND u.business_id = r.business_id
            WHERE ' . implode(' AND ', $where) . '
            ORDER BY CASE r.status WHEN \'ready\' THEN 0 WHEN \'received\' THEN 1
                     WHEN \'diagnosing\' THEN 2 WHEN \'waiting_parts\' THEN 3
                     WHEN \'repairing\' THEN 4 ELSE 5 END, r.created_at DESC
            LIMIT 300';
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    Response::ok($stmt->fetchAll());
}

function publicRepairStatus($db, $businessId, $jobNo)
{
    if ($jobNo === '' || strlen($jobNo) > 40) {
        Response::error('Enter a valid repair job number');
    }

    $stmt = $db->prepare(
        'SELECT id, job_no, device, status, promised_on, created_at
         FROM repair_jobs
         WHERE business_id = ? AND upper(job_no) = upper(?)'
    );
    $stmt->execute([$businessId, $jobNo]);
    $job = $stmt->fetch();
    if (!$job) {
        Response::error('No repair was found for that job number', 404);
    }

    $history = $db->prepare(
        'SELECT status, created_at FROM repair_status_log
         WHERE business_id = ? AND job_id = ? ORDER BY created_at, id'
    );
    $history->execute([$businessId, $job['id']]);
    unset($job['id']);
    $job['history'] = $history->fetchAll();
    Response::ok($job);
}

function createRepair($db, $businessId, $user)
{
    $input = Response::readJson();
    $device = repairText($input, 'device', 160);
    $problem = repairText($input, 'problem', 2000);
    $customerId = positiveIntOrNull($input['customer_id'] ?? null, 'Customer ID');
    $technicianId = positiveIntOrNull($input['technician_id'] ?? null, 'Technician ID');
    $imei = optionalText($input['serial_or_imei'] ?? null, 80);
    $condition = optionalText($input['condition_notes'] ?? null, 3000);
    $accessories = optionalText($input['accessories'] ?? null, 2000);
    $promisedOn = optionalDate($input['promised_on'] ?? null);
    $photos = $input['photo_urls'] ?? [];

    if (!is_array($photos) || count($photos) > 10) {
        Response::error('Provide up to 10 repair photo URLs');
    }
    foreach ($photos as $photo) {
        if (!is_string($photo) || strlen($photo) > 1000 || !filter_var($photo, FILTER_VALIDATE_URL) || !in_array(strtolower((string) parse_url($photo, PHP_URL_SCHEME)), ['https'], true)) {
            Response::error('Each repair photo must be an HTTPS URL');
        }
    }

    if ($customerId !== null) {
        $stmt = $db->prepare('SELECT 1 FROM customers WHERE id = ? AND business_id = ?');
        $stmt->execute([$customerId, $businessId]);
        if (!$stmt->fetchColumn()) {
            Response::error('Customer was not found');
        }
    }
    if ($technicianId !== null) {
        validateTechnician($db, $businessId, $technicianId);
    }

    $jobNo = newRepairNumber($db, $businessId);
    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO repair_jobs
                (business_id, job_no, customer_id, device, serial_or_imei, problem,
                 condition_notes, accessories, photo_urls, technician_id, promised_on)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?)
             RETURNING id, job_no'
        );
        $stmt->execute([
            $businessId, $jobNo, $customerId, $device, $imei, $problem, $condition,
            $accessories, json_encode(array_values($photos)), $technicianId, $promisedOn,
        ]);
        $job = $stmt->fetch();
        $log = $db->prepare(
            'INSERT INTO repair_status_log (business_id, job_id, status, note, user_id)
             VALUES (?, ?, \'received\', ?, ?)'
        );
        $log->execute([$businessId, $job['id'], 'Repair intake created', $user['id']]);
        Audit::record($db, $businessId, $user['id'], 'repair_created', 'repair_jobs', $job['id'], null, [
            'job_no' => $jobNo, 'customer_id' => $customerId, 'device' => $device,
            'technician_id' => $technicianId, 'status' => 'received',
        ]);
        $db->commit();
        Response::ok($job, 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function updateRepair($db, $businessId, $user, $input)
{
    $jobId = positiveIntOrNull($input['id'] ?? null, 'Repair ID');
    if ($jobId === null) {
        Response::error('Repair ID is required');
    }

    $db->beginTransaction();
    try {
        $stmt = $db->prepare('SELECT * FROM repair_jobs WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$jobId, $businessId]);
        $old = $stmt->fetch();
        if (!$old) {
            $db->rollBack();
            Response::error('Repair job was not found', 404);
        }
        if ($user['role'] === 'technician' && (int) $old['technician_id'] !== (int) $user['id']) {
            $db->rollBack();
            Response::error('You can only update repairs assigned to you', 403);
        }

        $action = $input['action'] ?? '';
        if ($action === 'add_part') {
            if (!in_array($user['role'], ['owner', 'manager', 'technician'], true)) {
                $db->rollBack();
                Response::error('You cannot record parts for this repair', 403);
            }
            addRepairPart($db, $businessId, $user, $old, $input);
            $db->commit();
            Response::ok(['id' => $jobId, 'part_added' => true]);
        }
        if ($action === 'return_part') {
            if (!in_array($user['role'], ['owner', 'manager', 'technician'], true)) {
                $db->rollBack();
                Response::error('You cannot return parts for this repair', 403);
            }
            returnRepairPart($db, $businessId, $user, $old, $input);
            $db->commit();
            Response::ok(['id' => $jobId, 'part_returned' => true]);
        }
        if ($action === 'record_payment') {
            recordRepairPayment($db, $businessId, $user, $old, $input);
            $db->commit();
            Response::ok(['id' => $jobId, 'payment_recorded' => true]);
        }

        $changes = [];
        $closed = in_array($old['status'], ['released', 'cancelled'], true);

        // Labor is read first so a release in the same save bills the new amount.
        if (array_key_exists('labor_charge', $input)) {
            $labor = moneyValue($input['labor_charge'], 'Labor charge');
            if ($labor !== number_format((float) $old['labor_charge'], 2, '.', '')) {
                if ($closed) {
                    $db->rollBack();
                    Response::error('The labor charge cannot be changed after the repair is closed');
                }
                $changes['labor_charge'] = $labor;
            }
        }

        $status = $input['status'] ?? null;
        if ($status === $old['status']) {
            $status = null;
        }
        if ($status !== null) {
            $transitions = [
                'received' => ['diagnosing', 'cancelled'],
                'diagnosing' => ['waiting_parts', 'repairing', 'ready', 'cancelled'],
                'waiting_parts' => ['repairing', 'cancelled'],
                'repairing' => ['waiting_parts', 'ready', 'cancelled'],
                'ready' => ['repairing', 'released'],
                'released' => [], 'cancelled' => [],
            ];
            if (!in_array($status, $transitions[$old['status']] ?? [], true)) {
                $db->rollBack();
                Response::error('That repair status change is not allowed');
            }
            if ($status === 'repairing' && empty($old['approved_at'])) {
                $db->rollBack();
                Response::error('Record customer approval of the estimate before repair work starts');
            }
            if ($status === 'cancelled') {
                $partsUsed = $db->prepare('SELECT 1 FROM repair_parts WHERE business_id = ? AND job_id = ? LIMIT 1');
                $partsUsed->execute([$businessId, $jobId]);
                if ($partsUsed->fetchColumn()) {
                    $db->rollBack();
                    Response::error('Return the recorded parts before cancelling this repair');
                }
            }
            if ($status === 'released') {
                releaseRepair($db, $businessId, $user, array_merge($old, $changes));
                $changes['released_at'] = date('c');
            }
            $changes['status'] = $status;
        }

        if (array_key_exists('estimate', $input)) {
            $newEstimate = optionalMoney($input['estimate'], 'Estimate');
            if ((float) $newEstimate !== (float) $old['estimate']) {
                if (in_array($old['status'], ['repairing', 'ready', 'released', 'cancelled'], true)) {
                    $db->rollBack();
                    Response::error('The estimate cannot be changed after repair work has started');
                }
                if (!empty($old['approved_at'])) {
                    $changes['approved_at'] = null;
                }
            }
            $changes['estimate'] = $newEstimate;
        }
        if (!empty($input['approved'])) {
            $estimate = $changes['estimate'] ?? $old['estimate'];
            if ($estimate === null || (float) $estimate < 0) {
                $db->rollBack();
                Response::error('Set a valid estimate before recording approval');
            }
            $currentApproval = array_key_exists('approved_at', $changes) ? $changes['approved_at'] : $old['approved_at'];
            $changes['approved_at'] = $currentApproval ?: date('Y-m-d H:i:sP');
        }
        if (array_key_exists('technician_id', $input)) {
            if ($user['role'] === 'technician') {
                $db->rollBack();
                Response::error('Only a manager can reassign a repair');
            }
            $technicianId = positiveIntOrNull($input['technician_id'], 'Technician ID');
            if ($technicianId !== null) {
                validateTechnician($db, $businessId, $technicianId);
            }
            $changes['technician_id'] = $technicianId;
        }
        foreach (['problem' => 2000, 'condition_notes' => 3000, 'accessories' => 2000, 'serial_or_imei' => 80] as $field => $maxLength) {
            if (array_key_exists($field, $input)) {
                $changes[$field] = $field === 'problem'
                    ? repairText($input, $field, $maxLength)
                    : optionalText($input[$field], $maxLength);
            }
        }
        if (array_key_exists('promised_on', $input)) {
            $changes['promised_on'] = optionalDate($input['promised_on']);
        }

        if ($changes) {
            $sets = [];
            $values = [];
            foreach ($changes as $column => $value) {
                $sets[] = $column . ' = ?' . ($column === 'status' ? '::repair_status' : '');
                $values[] = $value;
            }
            $values[] = $jobId;
            $values[] = $businessId;
            $update = $db->prepare('UPDATE repair_jobs SET ' . implode(', ', $sets) . ' WHERE id = ? AND business_id = ?');
            $update->execute($values);

            if (isset($changes['status'])) {
                $log = $db->prepare(
                    'INSERT INTO repair_status_log (business_id, job_id, status, note, user_id)
                     VALUES (?, ?, ?::repair_status, ?, ?)'
                );
                $log->execute([$businessId, $jobId, $changes['status'], optionalText($input['note'] ?? null, 1000), $user['id']]);
            }
            Audit::record($db, $businessId, $user['id'], 'repair_updated', 'repair_jobs', $jobId, repairAuditSnapshot($old), $changes);
        }

        $db->commit();
        Response::ok(['id' => $jobId, 'updated' => array_keys($changes)]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

function addRepairPart($db, $businessId, $user, $job, $input)
{
    if (in_array($job['status'], ['released', 'cancelled'], true)) {
        Response::error('Parts cannot be added to a closed repair');
    }
    $productId = positiveIntOrNull($input['product_id'] ?? null, 'Part product ID');
    $qty = positiveIntOrNull($input['qty'] ?? null, 'Part quantity');
    if ($productId === null || $qty === null || $qty > 10000) {
        Response::error('A valid part and quantity are required');
    }

    $stmt = $db->prepare(
        'SELECT p.id, p.name, p.cost_price, p.selling_price, p.stock_qty, c.type
         FROM products p LEFT JOIN categories c ON c.id = p.category_id AND c.business_id = p.business_id
         WHERE p.id = ? AND p.business_id = ? FOR UPDATE OF p'
    );
    $stmt->execute([$productId, $businessId]);
    $part = $stmt->fetch();
    if (!$part || $part['type'] !== 'part') {
        Response::error('Select an active inventory product categorized as a repair part');
    }
    if ((int) $part['stock_qty'] < $qty) {
        Response::error('Not enough part stock is available');
    }

    $update = $db->prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? AND business_id = ?');
    $update->execute([$qty, $productId, $businessId]);
    $line = $db->prepare(
        'INSERT INTO repair_parts (business_id, job_id, product_id, qty, unit_cost, unit_price, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $line->execute([$businessId, $job['id'], $productId, $qty, $part['cost_price'], $part['selling_price'], $user['id']]);
    $movement = $db->prepare(
        'INSERT INTO stock_movements (business_id, product_id, qty_change, reason, reference_id, note, user_id)
         VALUES (?, ?, ?, \'repair\', ?, ?, ?)'
    );
    $movement->execute([$businessId, $productId, -$qty, $job['id'], 'Used for repair ' . $job['job_no'], $user['id']]);
    Audit::record($db, $businessId, $user['id'], 'repair_part_used', 'repair_jobs', $job['id'], null, [
        'product_id' => $productId, 'product_name' => $part['name'], 'qty' => $qty,
    ]);
}

// Puts one recorded part line back into stock so a job can be cancelled or corrected.
function returnRepairPart($db, $businessId, $user, $job, $input)
{
    if (in_array($job['status'], ['released', 'cancelled'], true)) {
        Response::error('Parts cannot be returned from a closed repair');
    }
    $partId = positiveIntOrNull($input['part_id'] ?? null, 'Part line ID');
    if ($partId === null) {
        Response::error('Choose the part line to return');
    }
    $stmt = $db->prepare(
        'SELECT rp.id, rp.product_id, rp.qty, p.name
         FROM repair_parts rp
         JOIN products p ON p.id = rp.product_id AND p.business_id = rp.business_id
         WHERE rp.id = ? AND rp.business_id = ? AND rp.job_id = ?
         FOR UPDATE OF rp, p'
    );
    $stmt->execute([$partId, $businessId, $job['id']]);
    $part = $stmt->fetch();
    if (!$part) {
        Response::error('That part line was not found on this repair', 404);
    }

    $db->prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ? AND business_id = ?')
        ->execute([$part['qty'], $part['product_id'], $businessId]);
    $db->prepare('DELETE FROM repair_parts WHERE id = ? AND business_id = ?')->execute([$partId, $businessId]);
    $db->prepare(
        'INSERT INTO stock_movements (business_id, product_id, qty_change, reason, reference_id, note, user_id)
         VALUES (?, ?, ?, \'return\', ?, ?, ?)'
    )->execute([$businessId, $part['product_id'], $part['qty'], $job['id'], 'Returned from repair ' . $job['job_no'], $user['id']]);
    Audit::record($db, $businessId, $user['id'], 'repair_part_returned', 'repair_jobs', $job['id'], [
        'part_id' => $partId, 'product_id' => $part['product_id'], 'product_name' => $part['name'], 'qty' => $part['qty'],
    ], null);
}

function recordRepairPayment($db, $businessId, $user, $job, $input)
{
    if ($job['status'] !== 'released') Response::error('Payments can only be recorded for a released repair');
    $amount = moneyValue($input['amount'] ?? null, 'Payment');
    if ((float) $amount <= 0) Response::error('Payment must be greater than zero');
    $method = $input['method'] ?? '';
    $allowedMethods = ['cash', 'gcash', 'maya', 'card', 'bank'];
    if (!in_array($method, $allowedMethods, true)) Response::error('Select a valid payment method');
    $reference = optionalText($input['reference'] ?? null, 120);
    $paid = round((float) $job['paid_amount'], 2);
    $invoiceTotal = round((float) $job['invoice_total'], 2);
    if (round($paid + (float) $amount, 2) > $invoiceTotal) {
        Response::error('Payment cannot be more than the remaining invoice balance');
    }

    $accountCode = $method === 'cash' ? '1000' : '1010';
    $account = $db->prepare('SELECT id FROM accounts WHERE business_id = ? AND code = ? AND is_active = true');
    $account->execute([$businessId, $accountCode]);
    $paymentAccountId = $account->fetchColumn();
    $receivable = $db->prepare('SELECT id FROM accounts WHERE business_id = ? AND code = \'1100\' AND is_active = true');
    $receivable->execute([$businessId]);
    $receivableId = $receivable->fetchColumn();
    if (!$paymentAccountId || !$receivableId) Response::error('The cash/bank or receivable account is missing or inactive');

    $payment = $db->prepare(
        'INSERT INTO repair_payments (business_id, job_id, method, amount, reference, recorded_by)
         VALUES (?, ?, ?::payment_method, ?, ?, ?) RETURNING id'
    );
    $payment->execute([$businessId, $job['id'], $method, $amount, $reference, $user['id']]);
    $paymentId = $payment->fetchColumn();
    $entryNo = 'JRN-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    $entry = $db->prepare(
        "INSERT INTO journal_entries (business_id, entry_no, entry_date, memo, source_type, source_id, created_by)
         VALUES (?, ?, current_date, ?, 'repair_payment', ?, ?) RETURNING id"
    );
    $entry->execute([$businessId, $entryNo, 'Payment for repair ' . $job['job_no'], $paymentId, $user['id']]);
    $journalId = $entry->fetchColumn();
    $line = $db->prepare(
        'INSERT INTO journal_lines (business_id, journal_id, account_id, description, debit, credit)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $line->execute([$businessId, $journalId, $paymentAccountId, 'Repair payment ' . $job['job_no'], $amount, '0.00']);
    $line->execute([$businessId, $journalId, $receivableId, 'Repair receivable settled', '0.00', $amount]);
    $newPaid = number_format($paid + (float) $amount, 2, '.', '');
    $update = $db->prepare('UPDATE repair_jobs SET paid_amount = ? WHERE id = ? AND business_id = ?');
    $update->execute([$newPaid, $job['id'], $businessId]);
    Audit::record($db, $businessId, $user['id'], 'repair_payment_recorded', 'repair_payments', $paymentId, null, [
        'job_id' => $job['id'], 'amount' => $amount, 'method' => $method,
    ]);
}

function releaseRepair($db, $businessId, $user, $job)
{
    if ($job['status'] !== 'ready') {
        Response::error('Only a ready repair can be released');
    }
    $settings = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'repair'");
    $settings->execute([$businessId]);
    $setting = $settings->fetchColumn();
    $setting = $setting ? json_decode($setting, true) : [];
    $days = isset($setting['warranty_days']) ? (int) $setting['warranty_days'] : 30;
    $days = max(0, min($days, 3650));

    $parts = $db->prepare(
        'SELECT COALESCE(SUM(qty * unit_price), 0) AS parts_charge,
                COALESCE(SUM(qty * unit_cost), 0) AS parts_cost
         FROM repair_parts WHERE business_id = ? AND job_id = ?'
    );
    $parts->execute([$businessId, $job['id']]);
    $partTotals = $parts->fetch();
    $invoiceTotal = round((float) $job['labor_charge'] + (float) $partTotals['parts_charge'], 2);
    $partsCost = round((float) $partTotals['parts_cost'], 2);
    $invoice = $db->prepare('UPDATE repair_jobs SET invoice_total = ? WHERE id = ? AND business_id = ?');
    $invoice->execute([number_format($invoiceTotal, 2, '.', ''), $job['id'], $businessId]);

    if ($invoiceTotal > 0 || $partsCost > 0) {
        $codes = $db->prepare('SELECT id, code FROM accounts WHERE business_id = ? AND code IN (\'1100\', \'4100\', \'5000\', \'1200\') AND is_active = true');
        $codes->execute([$businessId]);
        $accountIds = [];
        foreach ($codes->fetchAll() as $account) $accountIds[$account['code']] = $account['id'];
        $requiredCodes = $invoiceTotal > 0 ? ['1100', '4100'] : [];
        if ($partsCost > 0) $requiredCodes = array_merge($requiredCodes, ['5000', '1200']);
        foreach (array_unique($requiredCodes) as $code) {
            if (!isset($accountIds[$code])) Response::error('The standard repair accounting accounts are missing or inactive');
        }
        $entryNo = 'JRN-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $entry = $db->prepare(
            "INSERT INTO journal_entries (business_id, entry_no, entry_date, memo, source_type, source_id, created_by)
             VALUES (?, ?, current_date, ?, 'repair_release', ?, ?) RETURNING id"
        );
        $entry->execute([$businessId, $entryNo, 'Repair invoice ' . $job['job_no'], $job['id'], $user['id']]);
        $journalId = $entry->fetchColumn();
        $line = $db->prepare(
            'INSERT INTO journal_lines (business_id, journal_id, account_id, description, debit, credit)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        if ($invoiceTotal > 0) {
            $line->execute([$businessId, $journalId, $accountIds['1100'], 'Repair invoice ' . $job['job_no'], number_format($invoiceTotal, 2, '.', ''), '0.00']);
            $line->execute([$businessId, $journalId, $accountIds['4100'], 'Repair service and parts revenue', '0.00', number_format($invoiceTotal, 2, '.', '')]);
        }
        if ($partsCost > 0) {
            $line->execute([$businessId, $journalId, $accountIds['5000'], 'Parts cost for repair ' . $job['job_no'], number_format($partsCost, 2, '.', ''), '0.00']);
            $line->execute([$businessId, $journalId, $accountIds['1200'], 'Parts inventory used for repair', '0.00', number_format($partsCost, 2, '.', '')]);
        }
        Audit::record($db, $businessId, $user['id'], 'repair_invoice_posted', 'journal_entries', $journalId, null, [
            'job_id' => $job['id'], 'invoice_total' => number_format($invoiceTotal, 2, '.', ''),
            'parts_cost' => number_format($partsCost, 2, '.', ''),
        ]);
    }

    $exists = $db->prepare("SELECT 1 FROM warranties WHERE business_id = ? AND source_type = 'repair' AND source_id = ?");
    $exists->execute([$businessId, $job['id']]);
    if (!$exists->fetchColumn()) {
        // The job number doubles as the receipt number so customers can look the warranty up.
        $warranty = $db->prepare(
            "INSERT INTO warranties (business_id, source_type, source_id, serial_or_imei, receipt_no, coverage, starts_on, ends_on)
             VALUES (?, 'repair', ?, ?, ?, ?, current_date, current_date + ?::integer)
             RETURNING id, ends_on"
        );
        $warranty->execute([$businessId, $job['id'], $job['serial_or_imei'], $job['job_no'], 'Repair workmanship', $days]);
        $created = $warranty->fetch();
        Audit::record($db, $businessId, $user['id'], 'warranty_created', 'warranties', $created['id'], null, [
            'source_type' => 'repair', 'job_id' => $job['id'], 'ends_on' => $created['ends_on'],
        ]);
    }
}

function validateTechnician($db, $businessId, $technicianId)
{
    $stmt = $db->prepare("SELECT 1 FROM users WHERE id = ? AND business_id = ? AND role = 'technician' AND is_active = true");
    $stmt->execute([$technicianId, $businessId]);
    if (!$stmt->fetchColumn()) {
        Response::error('Select an active technician in this business');
    }
}

function newRepairNumber($db, $businessId)
{
    $stmt = $db->prepare("SELECT value FROM settings WHERE business_id = ? AND key = 'repair'");
    $stmt->execute([$businessId]);
    $value = $stmt->fetchColumn();
    $settings = $value ? json_decode($value, true) : [];
    $prefix = preg_replace('/[^A-Za-z0-9-]/', '', $settings['job_prefix'] ?? 'JOB-');
    return $prefix . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
}

function repairText($input, $field, $maxLength)
{
    $value = trim((string) ($input[$field] ?? ''));
    if ($value === '' || strlen($value) > $maxLength) {
        Response::error(ucfirst(str_replace('_', ' ', $field)) . ' is required and must be under ' . $maxLength . ' characters');
    }
    return $value;
}

function optionalText($value, $maxLength)
{
    if ($value === null) {
        return null;
    }
    $value = trim((string) $value);
    if (strlen($value) > $maxLength) {
        Response::error('Text is too long');
    }
    return $value === '' ? null : $value;
}

function positiveIntOrNull($value, $label)
{
    if ($value === null || $value === '') {
        return null;
    }
    if (!filter_var($value, FILTER_VALIDATE_INT) || (int) $value < 1) {
        Response::error($label . ' must be a positive whole number');
    }
    return (int) $value;
}

function optionalDate($value)
{
    if ($value === null || $value === '') {
        return null;
    }
    $date = DateTime::createFromFormat('!Y-m-d', (string) $value);
    if (!$date || $date->format('Y-m-d') !== $value) {
        Response::error('Date must use YYYY-MM-DD format');
    }
    return $date->format('Y-m-d');
}

function optionalMoney($value, $label)
{
    if ($value === null || $value === '') {
        return null;
    }
    return moneyValue($value, $label);
}

function moneyValue($value, $label)
{
    if (!is_numeric($value) || (float) $value < 0 || (float) $value > 9999999999.99 || round((float) $value, 2) !== (float) $value) {
        Response::error($label . ' must be a non-negative amount with up to two decimals');
    }
    return number_format((float) $value, 2, '.', '');
}

function repairAuditSnapshot($job)
{
    return [
        'status' => $job['status'], 'technician_id' => $job['technician_id'],
        'estimate' => $job['estimate'], 'approved_at' => $job['approved_at'],
        'labor_charge' => $job['labor_charge'], 'promised_on' => $job['promised_on'],
    ];
}
