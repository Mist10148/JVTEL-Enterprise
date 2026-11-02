<?php

require_once __DIR__ . '/../../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST', 'DELETE']);

$user = Auth::requireRole(['owner']);
$db = Database::connect();
$businessId = (int) $user['business_id'];
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    listDocuments($db, $businessId);
}

Auth::checkCsrf();

if ($method === 'POST' && isset($_FILES['document'])) {
    uploadDocument($db, $businessId, $user);
}

if ($method === 'POST') {
    reindexDocument($db, $businessId, $_POST['id'] ?? Response::readJson()['id'] ?? 0);
}

deleteDocument($db, $businessId, (int) ($_GET['id'] ?? 0));

function listDocuments($db, $businessId)
{
    $stmt = $db->prepare(
        'SELECT id, name, file_type, audience, allowed_roles, status, error_message, chunk_count, created_at, updated_at
         FROM rag_documents WHERE business_id = ? ORDER BY created_at DESC'
    );
    $stmt->execute([$businessId]);
    Response::ok($stmt->fetchAll());
}

function uploadDocument($db, $businessId, $user)
{
    $file = $_FILES['document'];
    if ($file['error'] !== UPLOAD_ERR_OK || $file['size'] <= 0) {
        Response::error('Choose a valid knowledge document');
    }
    if ($file['size'] > (int) env('RAG_MAX_UPLOAD_BYTES', 10485760)) {
        Response::error('Knowledge documents must be 10 MB or smaller');
    }

    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $allowed = ['pdf', 'docx', 'txt', 'csv'];
    if (!in_array($extension, $allowed, true)) {
        Response::error('Only PDF, DOCX, TXT, and CSV documents are supported');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    if (!validMimeType($extension, $mime)) {
        Response::error('The file contents do not match its extension');
    }

    $audience = $_POST['audience'] ?? 'internal';
    if (!in_array($audience, ['public', 'internal'], true)) {
        Response::error('Unknown knowledge audience');
    }
    if ($audience === 'public') {
        Response::error('Public chatbot context is managed through published FAQs and products');
    }
    $roles = parseRoles($_POST['allowed_roles'] ?? '');

    $checksum = hash_file('sha256', $file['tmp_name']);
    $path = $businessId . '/' . bin2hex(random_bytes(16)) . '.' . $extension;
    uploadToStorage($file['tmp_name'], $path, $file['type'] ?: 'application/octet-stream');

    $document = null;
    try {
        $stmt = $db->prepare(
            'INSERT INTO rag_documents
                (business_id, uploaded_by, name, storage_path, file_type, checksum, audience, allowed_roles)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?::user_role[])
             RETURNING id, business_id, storage_path, file_type'
        );
        $stmt->execute([
            $businessId,
            $user['id'],
            basename($file['name']),
            $path,
            $extension,
            $checksum,
            $audience,
            postgresArray($roles),
        ]);
        $document = $stmt->fetch();
        Rag::indexDocument($db, $document);
        Response::ok(['id' => (int) $document['id'], 'status' => 'ready'], 201);
    } catch (Throwable $error) {
        deleteFromStorage($path);
        if ($document !== null) {
            $delete = $db->prepare('DELETE FROM rag_documents WHERE id = ?');
            $delete->execute([$document['id']]);
        }
        Response::error('The document could not be indexed', 422);
    }
}

function reindexDocument($db, $businessId, $id)
{
    $document = findDocument($db, $businessId, $id);
    if ($document === null) {
        Response::error('Knowledge document not found', 404);
    }

    try {
        Rag::indexDocument($db, $document);
        Response::ok(['id' => (int) $document['id'], 'status' => 'ready']);
    } catch (Throwable $error) {
        Response::error('The document could not be indexed', 422);
    }
}

function deleteDocument($db, $businessId, $id)
{
    $document = findDocument($db, $businessId, $id);
    if ($document === null) {
        Response::error('Knowledge document not found', 404);
    }

    deleteFromStorage($document['storage_path']);
    $stmt = $db->prepare('DELETE FROM rag_documents WHERE id = ? AND business_id = ?');
    $stmt->execute([$id, $businessId]);
    Response::ok();
}

function findDocument($db, $businessId, $id)
{
    if ((int) $id <= 0) {
        return null;
    }
    $stmt = $db->prepare('SELECT * FROM rag_documents WHERE id = ? AND business_id = ?');
    $stmt->execute([(int) $id, $businessId]);
    return $stmt->fetch() ?: null;
}

function parseRoles($rawRoles)
{
    $allowed = ['owner', 'manager', 'cashier', 'technician', 'bookkeeper'];
    $roles = array_filter(array_map('trim', explode(',', (string) $rawRoles)));
    foreach ($roles as $role) {
        if (!in_array($role, $allowed, true)) {
            Response::error('Unknown staff role');
        }
    }
    return array_values(array_unique($roles));
}

function validMimeType($extension, $mime)
{
    $allowed = [
        'pdf' => ['application/pdf'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
        'txt' => ['text/plain', 'application/octet-stream'],
        'csv' => ['text/plain', 'text/csv', 'application/vnd.ms-excel', 'application/octet-stream'],
    ];

    return in_array($mime, $allowed[$extension], true);
}

function postgresArray($values)
{
    return '{' . implode(',', array_map(function ($value) {
        return '"' . str_replace('"', '\\"', $value) . '"';
    }, $values)) . '}';
}

function uploadToStorage($localPath, $storagePath, $contentType)
{
    storageRequest('POST', $storagePath, file_get_contents($localPath), $contentType);
}

function deleteFromStorage($storagePath)
{
    storageRequest('DELETE', $storagePath, null, null);
}

function storageRequest($method, $storagePath, $body, $contentType)
{
    $bucket = env('RAG_STORAGE_BUCKET', 'msmease-ai-knowledge');
    $encodedPath = implode('/', array_map('rawurlencode', explode('/', $storagePath)));
    $url = rtrim(env('SUPABASE_URL'), '/') . '/storage/v1/object/' . rawurlencode($bucket) . '/' . $encodedPath;
    $headers = ['Authorization: Bearer ' . env('SUPABASE_SERVICE_ROLE_KEY')];
    if ($contentType !== null) {
        $headers[] = 'Content-Type: ' . $contentType;
        $headers[] = 'x-upsert: false';
    }
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30,
    ]);
    $response = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);

    if ($response === false || $status < 200 || $status >= 300) {
        throw new RuntimeException('Private storage request failed');
    }
}
