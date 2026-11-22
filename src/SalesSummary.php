<?php

class SalesSummary
{
    public static function today($db, $businessId)
    {
        $start = new DateTimeImmutable('today');
        $end = $start->modify('+1 day');

        // PostgreSQL may use UTC even when the shop's business day starts in Manila.
        $stmt = $db->prepare("SELECT COUNT(*) AS transaction_count, COALESCE(SUM(total), 0) AS sales_total
            FROM sales WHERE business_id = ? AND status = 'completed'
                AND created_at >= ?::timestamptz AND created_at < ?::timestamptz");
        $stmt->execute([$businessId, $start->format(DATE_ATOM), $end->format(DATE_ATOM)]);

        return ['date' => $start->format('Y-m-d'), 'sales' => $stmt->fetch()];
    }
}
