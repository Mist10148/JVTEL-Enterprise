<?php

// Keeps PHP sessions in the php_sessions table instead of files.
//
// Serverless hosts such as Vercel may answer each request from a different short-lived
// server, so a session file written by one request is missing on the next and staff
// would be signed out at random. bootstrap.php turns this on when SESSION_DRIVER is
// "database", or on Vercel when SESSION_DRIVER is not set.
//
// Unlike file sessions, two requests from the same browser at the same moment do not
// wait for each other: the one that finishes last saves its copy. That is acceptable
// here because the session only holds the signed-in user, the CSRF token and rate-limit
// counters.
class DbSessionHandler implements SessionHandlerInterface, SessionUpdateTimestampHandlerInterface
{
    // What read() returned, so write() can skip saving a session that did not change.
    private $loadedId = null;
    private $loadedData = null;

    public function open($path, $name): bool
    {
        return true;
    }

    public function close(): bool
    {
        return true;
    }

    public function read($id): string|false
    {
        $stmt = Database::connect()->prepare(
            "SELECT data FROM php_sessions
             WHERE id = ? AND updated_at > now() - make_interval(secs => ?)"
        );
        $stmt->execute([$id, $this->lifetime()]);
        $data = $stmt->fetchColumn();

        $this->loadedId = $id;
        $this->loadedData = $data === false ? '' : $data;

        return $this->loadedData;
    }

    public function write($id, $data): bool
    {
        // A visitor who never stored anything in the session gets no row.
        if ($data === '' && !($this->loadedId === $id && $this->loadedData !== '')) {
            return true;
        }

        if ($this->loadedId === $id && $this->loadedData === $data) {
            return $this->updateTimestamp($id, $data);
        }

        $stmt = Database::connect()->prepare(
            'INSERT INTO php_sessions (id, data, updated_at) VALUES (?, ?, now())
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()'
        );
        $stmt->execute([$id, $data]);

        return true;
    }

    public function destroy($id): bool
    {
        $stmt = Database::connect()->prepare('DELETE FROM php_sessions WHERE id = ?');
        $stmt->execute([$id]);

        if ($this->loadedId === $id) {
            $this->loadedData = '';
        }

        return true;
    }

    public function gc($max_lifetime): int|false
    {
        $stmt = Database::connect()->prepare(
            'DELETE FROM php_sessions WHERE updated_at < now() - make_interval(secs => ?)'
        );
        $stmt->execute([(int) $max_lifetime]);

        return $stmt->rowCount();
    }

    // With session.use_strict_mode on, PHP calls this to refuse ids the server never created.
    public function validateId($id): bool
    {
        $stmt = Database::connect()->prepare(
            "SELECT 1 FROM php_sessions
             WHERE id = ? AND updated_at > now() - make_interval(secs => ?)"
        );
        $stmt->execute([$id, $this->lifetime()]);

        return $stmt->fetchColumn() !== false;
    }

    // Called instead of write() when the session data did not change.
    public function updateTimestamp($id, $data): bool
    {
        $stmt = Database::connect()->prepare('UPDATE php_sessions SET updated_at = now() WHERE id = ?');
        $stmt->execute([$id]);

        return true;
    }

    private function lifetime()
    {
        return (int) ini_get('session.gc_maxlifetime');
    }
}
