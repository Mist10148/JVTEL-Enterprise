<?php

class Rag
{
    public static function search($db, $businessId, $query, $audience, $role = null)
    {
        $embedding = self::vector(Gemini::embed($query));
        $topK = (int) env('RAG_TOP_K', 6);
        $minimum = (float) env('RAG_MIN_SIMILARITY', 0.65);

        $sql = 'SELECT d.id AS document_id, d.name, c.chunk_number, c.content,
                       1 - (c.embedding <=> ?::vector) AS similarity
                FROM rag_chunks c
                JOIN rag_documents d ON d.id = c.document_id
                WHERE c.business_id = ? AND d.status = \'ready\'
                  AND (
                    d.audience = \'public\'
                    OR (? = \'staff\' AND d.audience = \'internal\'
                        AND (cardinality(d.allowed_roles) = 0 OR ?::user_role = any(d.allowed_roles)))
                  )
                ORDER BY c.embedding <=> ?::vector
                LIMIT ?';
        $stmt = $db->prepare($sql);
        $stmt->execute([$embedding, $businessId, $audience, $role, $embedding, $topK]);

        $sources = [];
        foreach ($stmt->fetchAll() as $row) {
            if ((float) $row['similarity'] < $minimum) {
                continue;
            }
            $sources[] = [
                'document_id' => (int) $row['document_id'],
                'name' => $row['name'],
                'chunk_number' => (int) $row['chunk_number'],
                'content' => $row['content'],
                'similarity' => round((float) $row['similarity'], 3),
            ];
        }

        return $sources;
    }

    public static function indexDocument($db, $document)
    {
        self::setDocumentStatus($db, $document['id'], 'indexing');

        try {
            $path = self::download($document['storage_path']);
            $text = self::extractText($path, $document['file_type']);
            @unlink($path);
            $chunks = self::chunk($text);

            if (count($chunks) === 0) {
                throw new RuntimeException('The document has no readable text');
            }

            $vectors = [];
            foreach ($chunks as $chunk) {
                $vectors[] = Gemini::embed($chunk);
            }

            $db->beginTransaction();
            $delete = $db->prepare('DELETE FROM rag_chunks WHERE document_id = ?');
            $delete->execute([$document['id']]);
            $insert = $db->prepare(
                'INSERT INTO rag_chunks (business_id, document_id, chunk_number, content, content_hash, embedding)
                 VALUES (?, ?, ?, ?, ?, ?::vector)'
            );
            foreach ($chunks as $number => $chunk) {
                $insert->execute([
                    $document['business_id'],
                    $document['id'],
                    $number,
                    $chunk,
                    hash('sha256', $chunk),
                    self::vector($vectors[$number]),
                ]);
            }
            $ready = $db->prepare(
                "UPDATE rag_documents SET status = 'ready', error_message = null, chunk_count = ? WHERE id = ?"
            );
            $ready->execute([count($chunks), $document['id']]);
            $db->commit();
        } catch (Throwable $error) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            self::setDocumentStatus($db, $document['id'], 'failed', $error->getMessage());
            throw $error;
        }
    }

    public static function chunk($text)
    {
        $text = preg_replace('/\s+/u', ' ', trim($text));
        $size = (int) env('RAG_CHUNK_SIZE', 1200);
        $overlap = (int) env('RAG_CHUNK_OVERLAP', 200);
        $chunks = [];

        while ($text !== '') {
            $remainingLength = mb_strlen($text);
            $part = mb_substr($text, 0, $size);
            if ($remainingLength > $size) {
                $break = mb_strrpos($part, ' ');
                if ($break !== false && $break > $size / 2) {
                    $part = mb_substr($part, 0, $break);
                }
            }
            $chunks[] = trim($part);
            if ($remainingLength <= $size) {
                break;
            }
            $offset = max(1, mb_strlen($part) - $overlap);
            $text = trim(mb_substr($text, $offset));
        }

        return array_values(array_filter($chunks));
    }

    public static function extractText($path, $fileType)
    {
        if ($fileType === 'txt' || $fileType === 'csv') {
            return (string) file_get_contents($path);
        }

        if ($fileType === 'docx') {
            $zip = new ZipArchive();
            if ($zip->open($path) !== true) {
                throw new RuntimeException('The DOCX file could not be opened');
            }
            $xml = $zip->getFromName('word/document.xml');
            $zip->close();
            return strip_tags(str_replace('</w:p>', "\n", (string) $xml));
        }

        if ($fileType === 'pdf') {
            $command = 'pdftotext -layout ' . escapeshellarg($path) . ' -';
            $text = shell_exec($command);
            if (!is_string($text) || trim($text) === '') {
                throw new RuntimeException('PDF text extraction failed');
            }
            return $text;
        }

        throw new RuntimeException('Unsupported document type');
    }

    private static function download($storagePath)
    {
        $bucket = env('RAG_STORAGE_BUCKET', 'msmease-ai-knowledge');
        $url = rtrim(env('SUPABASE_URL'), '/') . '/storage/v1/object/' . rawurlencode($bucket) . '/' . $storagePath;
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . env('SUPABASE_SERVICE_ROLE_KEY')],
            CURLOPT_TIMEOUT => 30,
        ]);
        $contents = curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);

        if ($contents === false || $status < 200 || $status >= 300) {
            throw new RuntimeException('Knowledge document download failed');
        }

        $path = tempnam(sys_get_temp_dir(), 'msmease-rag-');
        file_put_contents($path, $contents);
        return $path;
    }

    private static function setDocumentStatus($db, $id, $status, $message = null)
    {
        $stmt = $db->prepare('UPDATE rag_documents SET status = ?, error_message = ? WHERE id = ?');
        $stmt->execute([$status, $message, $id]);
    }

    private static function vector($values)
    {
        return '[' . implode(',', array_map('floatval', $values)) . ']';
    }
}
