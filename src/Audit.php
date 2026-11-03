<?php

class Audit
{
    public static function record($db, $businessId, $userId, $action, $entity, $entityId, $oldValue = null, $newValue = null)
    {
        $stmt = $db->prepare(
            'INSERT INTO audit_log (business_id, user_id, action, entity, entity_id, old_value, new_value)
             VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb)'
        );
        $stmt->execute([
            $businessId,
            $userId,
            $action,
            $entity,
            $entityId,
            $oldValue === null ? null : json_encode($oldValue),
            $newValue === null ? null : json_encode($newValue),
        ]);
    }
}
