<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET', 'POST']);
$user=Auth::requireFeature('sales', $_SERVER['REQUEST_METHOD']==='GET'?'view':'create');
$db=Database::connect();
$businessId=(int)$user['business_id'];
if($_SERVER['REQUEST_METHOD']==='GET') {
    $q=trim($_GET['q']??'');
    $term='%'.$q.'%';
    $stmt=$db->prepare('SELECT id,sku,name,stock_qty,selling_price FROM products WHERE business_id=? AND stock_qty>0 AND (?=\'%%\' OR name ILIKE ? OR COALESCE(sku,\'\') ILIKE ? OR COALESCE(barcode,\'\') ILIKE ?) ORDER BY name LIMIT 300');
    $stmt->execute([$businessId, $term, $term, $term, $term]);
    $settings=$db->prepare("SELECT value FROM settings WHERE business_id=? AND key='checkout'");
    $settings->execute([$businessId]);
    $checkout=$settings->fetchColumn();
    Response::ok(['products'=>$stmt->fetchAll(), 'checkout'=>$checkout?json_decode($checkout, true):['tax_rate'=>0, 'tax_enabled'=>false]]);
}
Auth::checkCsrf();
$in=Response::readJson();
$items=$in['items']??[];
$payments=$in['payments']??[];
$discount=$in['discount']??0;
$customer=$in['customer_id']??null;
if(!is_array($items)||count($items)<1||count($items)>100||!is_array($payments)||count($payments)<1||count($payments)>10||!is_numeric($discount)||(float)$discount<0)Response::error('Add sale items and at least one valid payment');
$customer=$customer===''||$customer===null?null:filter_var($customer, FILTER_VALIDATE_INT);
if($customer!==null) {
    $q=$db->prepare('SELECT 1 FROM customers WHERE id=? AND business_id=?');
    $q->execute([$customer, $businessId]);
    if(!$q->fetchColumn())Response::error('Customer not found');
}
$allowed=['cash', 'gcash', 'maya', 'card', 'bank'];
$paymentTotal=0;
foreach($payments as $p) {
    if(!in_array($p['method']??'', $allowed, true)||!is_numeric($p['amount']??null)||(float)$p['amount']<=0)Response::error('Use a valid payment method and positive amount');
    $paymentTotal+=(float)$p['amount'];
}
$db->beginTransaction();
try {
    $normalized=[];
    $subtotal=0;
    foreach($items as $item) {
        $id=filter_var($item['product_id']??null, FILTER_VALIDATE_INT);
        $qty=filter_var($item['qty']??null, FILTER_VALIDATE_INT);
        if(!$id||!$qty||$qty<1)throw new RuntimeException('Each sale line needs a product and positive whole-number quantity');
        $q=$db->prepare('SELECT id,name,stock_qty,selling_price,cost_price FROM products WHERE id=? AND business_id=? FOR UPDATE');
        $q->execute([$id, $businessId]);
        $product=$q->fetch();
        if(!$product)throw new RuntimeException('A selected product could not be found');
        if((int)$product['stock_qty']<$qty)throw new RuntimeException('Not enough stock for '.$product['name']);
        $line=round((float)$product['selling_price']*$qty, 2);
        $subtotal+=$line;
        $normalized[]=['product'=>$product, 'qty'=>$qty, 'line'=>$line];
    }
    $discount=(float)$discount;
    if($discount>$subtotal)throw new RuntimeException('Discount cannot exceed the sale subtotal');
    $settings=$db->prepare("SELECT value FROM settings WHERE business_id=? AND key='checkout'");
    $settings->execute([$businessId]);
    $checkout=$settings->fetchColumn();
    $checkout=$checkout?json_decode($checkout, true):[];
    $tax=filter_var($checkout['tax_enabled']??false, FILTER_VALIDATE_BOOLEAN)?round(($subtotal-$discount)*(float)($checkout['tax_rate']??0)/100, 2):0;
    $total=round($subtotal-$discount+$tax, 2);
    if(abs($paymentTotal-$total)>0.009)throw new RuntimeException('Payment total must equal the sale total');
    $receipt='POS-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(3)));
    $q=$db->prepare("INSERT INTO sales(business_id,receipt_no,customer_id,cashier_id,subtotal,discount,tax,total,status) VALUES(?,?,?,?,?,?,?,?,'completed') RETURNING id,receipt_no,total");
    $q->execute([$businessId, $receipt, $customer, $user['id'], $subtotal, $discount, $tax, $total]);
    $sale=$q->fetch();
    $lineStmt=$db->prepare('INSERT INTO sale_items(business_id,sale_id,product_id,qty,unit_price,unit_cost,discount,line_total) VALUES(?,?,?,?,?,?,?,?)');
    $stockStmt=$db->prepare("UPDATE products SET stock_qty=stock_qty-? WHERE id=? AND business_id=?");
    $move=$db->prepare("INSERT INTO stock_movements(business_id,product_id,qty_change,reason,reference_id,note,user_id) VALUES(?,?,?,'sale',?,?,?)");
    $allocated=0;
    foreach($normalized as $index=>$line) {
        $p=$line['product'];
        $lineDiscount=$index===array_key_last($normalized)?round($discount-$allocated, 2):round($discount*$line['line']/$subtotal, 2);
        $allocated+=$lineDiscount;
        $netLine=round($line['line']-$lineDiscount, 2);
        $lineStmt->execute([$businessId, $sale['id'], $p['id'], $line['qty'], $p['selling_price'], $p['cost_price'], $lineDiscount, $netLine]);
        $stockStmt->execute([$line['qty'], $p['id'], $businessId]);
        $move->execute([$businessId, $p['id'], -$line['qty'], $sale['id'], 'Sale '.$receipt, $user['id']]);
    }
    $pay=$db->prepare('INSERT INTO payments(business_id,sale_id,method,amount,reference) VALUES(?,?,?,?,?)');
    foreach($payments as $p)$pay->execute([$businessId, $sale['id'], $p['method'], $p['amount'], trim($p['reference']??'')?:null]);
    $codes=$db->prepare('SELECT id,code FROM accounts WHERE business_id=? AND is_active=true AND code IN ('1000','1010','1200','4000','2100','5000')');
    $codes->execute([$businessId]);
    $accountIds=[];
    foreach($codes->fetchAll() as $a)$accountIds[$a['code']]=(int)$a['id'];
    foreach(['1000', '1010', '1200', '4000', '2100', '5000'] as $code)if(!isset($accountIds[$code]))throw new RuntimeException('The seeded accounting chart is required to post a sale. Apply the finance migration and activate its standard accounts.');
    $entryNo='JRN-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(3)));
    $je=$db->prepare("INSERT INTO journal_entries(business_id,entry_no,entry_date,memo,source_type,source_id,created_by) VALUES(?,?,current_date,?,'sale',?,?) RETURNING id");
    $je->execute([$businessId, $entryNo, 'Point-of-sale receipt '.$receipt, $sale['id'], $user['id']]);
    $journalId=$je->fetchColumn();
    $jl=$db->prepare('INSERT INTO journal_lines(business_id,journal_id,account_id,description,debit,credit) VALUES(?,?,?,?,?,?)');
    $debits=[];
    foreach($payments as $p) {
        $code=$p['method']==='cash'?'1000':'1010';
        $debits[$code]=($debits[$code]??0)+(float)$p['amount'];
    }
    foreach($debits as $code=>$amount)$jl->execute([$businessId, $journalId, $accountIds[$code], 'POS receipt '.$receipt, number_format($amount, 2, '.', ''), '0.00']);
    $revenue=round($subtotal-$discount, 2);
    if($revenue>0)$jl->execute([$businessId, $journalId, $accountIds['4000'], 'Retail sale '.$receipt, '0.00', number_format($revenue, 2, '.', '')]);
    if($tax>0)$jl->execute([$businessId, $journalId, $accountIds['2100'], 'Tax on sale '.$receipt, '0.00', number_format($tax, 2, '.', '')]);
    $costTotal=0;
    foreach($normalized as $line)$costTotal+=round((float)$line['product']['cost_price']*$line['qty'], 2);
    if($costTotal>0) {
        $jl->execute([$businessId, $journalId, $accountIds['5000'], 'Cost of goods sold '.$receipt, number_format($costTotal, 2, '.', ''), '0.00']);
        $jl->execute([$businessId, $journalId, $accountIds['1200'], 'Inventory relieved '.$receipt, '0.00', number_format($costTotal, 2, '.', '')]);
    }
    Audit::record($db, $businessId, $user['id'], 'sale_completed', 'sales', $sale['id'], null, ['receipt_no'=>$receipt, 'total'=>$total, 'items'=>count($normalized)]);
    $db->commit();
    Response::ok(['id'=>$sale['id'], 'receipt_no'=>$receipt, 'total'=>$total], 201);
}
catch(Throwable $e) {
    if($db->inTransaction())$db->rollBack();
    if($e instanceof RuntimeException)Response::error($e->getMessage());
    throw $e;
}
