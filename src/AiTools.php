<?php

class AiTools
{
    public static function execute($db, $businessId, $user, $tool, $query)
    {
        $role = $user['role'];
        if (!self::isAllowedForRole($tool, $role)) {
            return null;
        }

        if ($tool === 'stock_status') {
            return self::stockStatus($db, $businessId, $role, $query);
        }
        if ($tool === 'sales_summary') {
            return self::salesSummary($db, $businessId);
        }
        if ($tool === 'repair_status') {
            return self::repairStatus($db, $businessId, $query);
        }
        if ($tool === 'business_settings') {
            return self::businessSettings($db, $businessId);
        }

        return null;
    }

    public static function isAllowedForRole($tool, $role)
    {
        $allowed = [
            'stock_status' => ['owner', 'manager', 'cashier', 'technician'],
            'sales_summary' => ['owner', 'manager', 'bookkeeper'],
            'repair_status' => ['owner', 'manager', 'technician'],
            'business_settings' => ['owner', 'manager', 'cashier', 'technician', 'bookkeeper'],
        ];

        return isset($allowed[$tool]) && in_array($role, $allowed[$tool], true);
    }

    private static function stockStatus($db, $businessId, $role, $query)
    {
        $stmt = $db->prepare(
            'SELECT name, brand, selling_price, stock_qty, reorder_point
             FROM products
             WHERE business_id = ? AND (name ILIKE ? OR sku ILIKE ?)
             ORDER BY name LIMIT 5'
        );
        $pattern = '%' . $query . '%';
        $stmt->execute([$businessId, $pattern, $pattern]);
        $products = $stmt->fetchAll();

        foreach ($products as &$product) {
            $product['availability'] = $product['stock_qty'] <= 0 ? 'out of stock'
                : ($product['stock_qty'] <= $product['reorder_point'] ? 'low stock' : 'in stock');
            if (!in_array($role, ['owner', 'manager'], true)) {
                unset($product['stock_qty'], $product['reorder_point']);
            }
        }

        return ['products' => $products];
    }

    private static function salesSummary($db, $businessId)
    {
        $stmt = $db->prepare(
            "SELECT count(*) AS transaction_count, coalesce(sum(total), 0) AS total_sales
             FROM sales WHERE business_id = ? AND status = 'completed'
               AND created_at >= date_trunc('day', now())"
        );
        $stmt->execute([$businessId]);
        return ['today' => $stmt->fetch()];
    }

    private static function repairStatus($db, $businessId, $query)
    {
        $stmt = $db->prepare(
            'SELECT job_no, device, status, promised_on, released_at
             FROM repair_jobs WHERE business_id = ? AND job_no ILIKE ? LIMIT 1'
        );
        $stmt->execute([$businessId, '%' . $query . '%']);
        return ['repair' => $stmt->fetch() ?: null];
    }

    private static function businessSettings($db, $businessId)
    {
        $stmt = $db->prepare(
            'SELECT name, address, phone, email, hours, messenger_url FROM businesses WHERE id = ?'
        );
        $stmt->execute([$businessId]);
        return ['business' => $stmt->fetch() ?: null];
    }
}
