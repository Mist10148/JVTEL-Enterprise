<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'PUT']);
$method = $_SERVER['REQUEST_METHOD'];
$db = Database::connect();

if ($method === 'GET' && (isset($_GET['imei']) || isset($_GET['receipt_no']))) {
    publicWarrantyLookup($db, businessId());
}

$action = $method === 'GET' ? 'view' : ($method === 'POST' ? 'create' : 'edit');
$user = Auth::requireFeature('warranties', $action);
$businessId = (int) $user['business_id'];

if ($method === 'GET') {
    $view = $_GET['view'] ?? '';
    if ($view === 'warranties') {
        Response::ok(listWarranties($db, $businessId));
    }
    if ($view === 'workspace') {
        Response::ok([
            'warranties' => listWarranties($db, $businessId),
            'claims' => listWarrantyClaims($db, $businessId),
        ]);
    }
    Response::ok(listWarrantyClaims($db, $businessId));
}
Auth::checkCsrf();
$input = Response::readJson();
if ($method === 'POST') {
    createWarrantyClaim($db, $businessId, $user, $input);
}
updateWarrantyClaim($db, $businessId, $user, $input);

function publicWarrantyLookup($db, $businessId)
{
    limitPublicLookups();
    $imei = $_GET['imei'] ?? '';
    $receipt = $_GET['receipt_no'] ?? '';
    if (!is_string($imei) || !is_string($receipt)) {
        Response::error('Enter an IMEI, serial number or receipt number');
    }
    $imei = trim($imei);
    $receipt = trim($receipt);
    if (($imei === '') === ($receipt === '')) {
        Response::error('Enter either an IMEI/serial number or a receipt number');
    }
    $value = $imei !== '' ? $imei : $receipt;
    if (strlen($value) > 100) Response::error('Lookup value is too long');
    $column = $imei !== '' ? 'serial_or_imei' : 'receipt_no';
    // Several individually numbered units on a receipt can share identical coverage.
    $select = $receipt !== '' ? 'SELECT DISTINCT' : 'SELECT';
    $limit = $receipt !== '' ? '100' : '10';
    $stmt = $db->prepare(
        $select . " source_type, coverage, starts_on, ends_on,
                CASE WHEN ?::date < starts_on THEN 'not_started'
                     WHEN ?::date <= ends_on THEN 'active' ELSE 'expired' END AS status
         FROM warranties WHERE business_id = ? AND upper(" . $column . ") = upper(?)
         ORDER BY starts_on DESC, coverage LIMIT " . $limit
    );
    $today = date('Y-m-d');
    $stmt->execute([$today, $today, $businessId, $value]);
    $warranties = $stmt->fetchAll();
    if (!$warranties) Response::error('No warranty was found for that number', 404);
    Response::ok(['warranties' => $warranties]);
}

// Receipt numbers count up (OR-000001, OR-000002...), so limit how many lookups one
// browser can make. This is per session, which is enough for the prototype.
function limitPublicLookups()
{
    $maxLookups = 20;
    $windowSeconds = 600;
    $now = time();
    $window = $_SESSION['warranty_lookups'] ?? ['started_at' => $now, 'count' => 0];

    if ($now - $window['started_at'] >= $windowSeconds) {
        $window = ['started_at' => $now, 'count' => 0];
    }

    if ($window['count'] >= $maxLookups) {
        Response::error('Too many warranty checks. Please wait a few minutes and try again.', 429);
    }

    $window['count']++;
    $_SESSION['warranty_lookups'] = $window;
}

// Staff search for warranty records, so a claim can be filed against the right one.
function listWarranties($db, $businessId)
{
    $search = trim((string) ($_GET['q'] ?? ''));
    if (strlen($search) > 100) Response::error('Search is too long');
    $term = '%' . $search . '%';
    $stmt = $db->prepare(
        "SELECT w.id, w.source_type, w.source_id, w.serial_or_imei, w.receipt_no, w.coverage,
                w.starts_on, w.ends_on,
                CASE WHEN ?::date < w.starts_on THEN 'not_started'
                     WHEN ?::date <= w.ends_on THEN 'active' ELSE 'expired' END AS status,
                COALESCE(sc.name, rc.name) AS customer_name
         FROM warranties w
         LEFT JOIN sales s ON w.source_type = 'sale' AND s.id = w.source_id AND s.business_id = w.business_id
         LEFT JOIN customers sc ON sc.id = s.customer_id AND sc.business_id = w.business_id
         LEFT JOIN repair_jobs r ON w.source_type = 'repair' AND r.id = w.source_id AND r.business_id = w.business_id
         LEFT JOIN customers rc ON rc.id = r.customer_id AND rc.business_id = w.business_id
         WHERE w.business_id = ?
           AND (COALESCE(w.serial_or_imei, '') ILIKE ? OR COALESCE(w.receipt_no, '') ILIKE ?
                OR COALESCE(sc.name, rc.name, '') ILIKE ?)
         ORDER BY w.ends_on DESC, w.id DESC
         LIMIT 100"
    );
    $today = date('Y-m-d');
    $stmt->execute([$today, $today, $businessId, $term, $term, $term]);
    return $stmt->fetchAll();
}

function listWarrantyClaims($db, $businessId)
{
    $status = trim($_GET['status'] ?? '');
    $allowed = ['new', 'approved', 'denied', 'repaired', 'closed'];
    if ($status !== '' && !in_array($status, $allowed, true)) Response::error('Unknown claim status');
    $where = ['c.business_id = ?'];
    $params = [$businessId];
    if ($status !== '') {
        $where[] = 'c.status = ?';
        $params[] = $status;
    }
    $stmt = $db->prepare(
        'SELECT c.id, c.claim_no, c.warranty_id, c.customer_id, customer.name AS customer_name,
                c.repair_job_id, r.job_no, r.technician_id, c.issue, c.status, c.resolution,
                c.created_at, c.updated_at, w.serial_or_imei, w.receipt_no, w.starts_on, w.ends_on,
                creator.name AS created_by_name, updater.name AS updated_by_name
         FROM warranty_claims c
         JOIN warranties w ON w.id = c.warranty_id AND w.business_id = c.business_id
         LEFT JOIN customers customer ON customer.id = c.customer_id AND customer.business_id = c.business_id
         LEFT JOIN repair_jobs r ON r.id = c.repair_job_id AND r.business_id = c.business_id
         LEFT JOIN users creator ON creator.id = c.created_by AND creator.business_id = c.business_id
         LEFT JOIN users updater ON updater.id = c.updated_by AND updater.business_id = c.business_id
         WHERE ' . implode(' AND ', $where) . ' ORDER BY c.created_at DESC LIMIT 300'
    );
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function createWarrantyClaim($db, $businessId, $user, $input)
{
    $warrantyId = validWarrantyId($input['warranty_id'] ?? null);
    $repairJobId = validWarrantyId($input['repair_job_id'] ?? null);
    $issue = trim((string) ($input['issue'] ?? ''));
    if ($warrantyId === null || $issue === '' || strlen($issue) > 2000) {
        Response::error('Choose a warranty and describe the claim in 2000 characters or fewer');
    }
    $db->beginTransaction();
    try {
        $warrantyStmt = $db->prepare('SELECT id, source_type, source_id, serial_or_imei, ends_on FROM warranties WHERE id = ? AND business_id = ? FOR SHARE');
        $warrantyStmt->execute([$warrantyId, $businessId]);
        $warranty = $warrantyStmt->fetch();
        if (!$warranty) {
            $db->rollBack();
            Response::error('Warranty record was not found', 404);
        }
        // ends_on is the last covered day, so a claim on that day is still allowed.
        if (date('Y-m-d') > $warranty['ends_on']) {
            $db->rollBack();
            Response::error('This warranty has expired, so a claim cannot be filed');
        }
        $customerId = null;
        if ($warranty['source_type'] === 'sale') {
            $source = $db->prepare('SELECT customer_id FROM sales WHERE id = ? AND business_id = ?');
            $source->execute([$warranty['source_id'], $businessId]);
            $customerId = $source->fetchColumn() ?: null;
        } else {
            $source = $db->prepare('SELECT customer_id FROM repair_jobs WHERE id = ? AND business_id = ?');
            $source->execute([$warranty['source_id'], $businessId]);
            $customerId = $source->fetchColumn() ?: null;
        }
        if ($repairJobId !== null) {
            $job = $db->prepare('SELECT customer_id, serial_or_imei FROM repair_jobs WHERE id = ? AND business_id = ?');
            $job->execute([$repairJobId, $businessId]);
            $repair = $job->fetch();
            if (!$repair || ($customerId !== null && (int) $repair['customer_id'] !== (int) $customerId)
                || ($warranty['serial_or_imei'] && $repair['serial_or_imei'] !== $warranty['serial_or_imei'])) {
                $db->rollBack();
                Response::error('The repair job does not match this warranty');
            }
            $customerId = $repair['customer_id'] ?: $customerId;
        }
        $claimNo = 'CLM-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $stmt = $db->prepare(
            'INSERT INTO warranty_claims (business_id, claim_no, warranty_id, customer_id, repair_job_id, issue, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id, claim_no, status'
        );
        $stmt->execute([$businessId, $claimNo, $warrantyId, $customerId, $repairJobId, $issue, $user['id']]);
        $claim = $stmt->fetch();
        Audit::record($db, $businessId, $user['id'], 'warranty_claim_created', 'warranty_claims', $claim['id'], null, [
            'claim_no' => $claimNo, 'warranty_id' => $warrantyId, 'repair_job_id' => $repairJobId,
        ]);
        $db->commit();
        Response::ok($claim, 201);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function updateWarrantyClaim($db, $businessId, $user, $input)
{
    $id = validWarrantyId($input['id'] ?? null);
    $status = $input['status'] ?? '';
    $resolution = trim((string) ($input['resolution'] ?? ''));
    if ($id === null || !in_array($status, ['approved', 'denied', 'repaired', 'closed'], true) || strlen($resolution) > 2000) {
        Response::error('Choose a valid claim, status, and resolution');
    }
    $db->beginTransaction();
    try {
        $stmt = $db->prepare('SELECT * FROM warranty_claims WHERE id = ? AND business_id = ? FOR UPDATE');
        $stmt->execute([$id, $businessId]);
        $claim = $stmt->fetch();
        if (!$claim) {
            $db->rollBack();
            Response::error('Warranty claim was not found', 404);
        }
        // Approving or denying a claim is a manager decision (PRD role table).
        if (in_array($status, ['approved', 'denied'], true) && !in_array($user['role'], ['owner', 'manager'], true)) {
            $db->rollBack();
            Response::error('Only a manager or owner can approve or deny a warranty claim', 403);
        }
        if ($user['role'] === 'technician') {
            if ($claim['repair_job_id'] === null) {
                $db->rollBack();
                Response::error('A manager must update claims without an assigned repair', 403);
            }
            $job = $db->prepare('SELECT technician_id FROM repair_jobs WHERE id = ? AND business_id = ?');
            $job->execute([$claim['repair_job_id'], $businessId]);
            if ((int) $job->fetchColumn() !== (int) $user['id']) {
                $db->rollBack();
                Response::error('You can only update claims for repairs assigned to you', 403);
            }
        }
        $transitions = [
            'new' => ['approved', 'denied'], 'approved' => ['repaired', 'closed'],
            'denied' => ['closed'], 'repaired' => ['closed'], 'closed' => [],
        ];
        if (!in_array($status, $transitions[$claim['status']] ?? [], true)) {
            $db->rollBack();
            Response::error('That warranty claim status change is not allowed');
        }
        if (in_array($status, ['denied', 'repaired', 'closed'], true) && $resolution === '') {
            $db->rollBack();
            Response::error('Add a resolution note for this claim status');
        }
        $update = $db->prepare('UPDATE warranty_claims SET status = ?, resolution = ?, updated_by = ? WHERE id = ? AND business_id = ?');
        $update->execute([$status, $resolution ?: null, $user['id'], $id, $businessId]);
        Audit::record($db, $businessId, $user['id'], 'warranty_claim_updated', 'warranty_claims', $id, [
            'status' => $claim['status'], 'resolution' => $claim['resolution'],
        ], ['status' => $status, 'resolution' => $resolution ?: null]);
        $db->commit();
        Response::ok(['id' => $id, 'status' => $status]);
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function validWarrantyId($value)
{
    return filter_var($value, FILTER_VALIDATE_INT) && (int) $value > 0 ? (int) $value : null;
}
