<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET', 'POST', 'PUT']);
$method = $_SERVER['REQUEST_METHOD'];
$action = '';
$input = [];
if ($method !== 'GET') {
    Auth::checkCsrf();
    $input = Response::readJson();
    $action = $input['action'] ?? '';
}
$user = Auth::requireFeature('inventory', $method === 'GET' ? 'view' : ($method === 'POST' ? 'create' : 'edit'));
$db = Database::connect();
$businessId = (int) $user['business_id'];
if ($method === 'GET') {
    if (($_GET['view'] ?? '') === 'categories') {
        $q=$db->prepare("SELECT id,name FROM categories WHERE business_id=? AND type IN ('product','part') ORDER BY name");
        $q->execute([$businessId]);
        Response::ok($q->fetchAll());
    }
    $term = trim($_GET['q'] ?? '');
    $query = '%'.$term.'%';
    $stmt=$db->prepare('SELECT p.id,p.sku,p.name,p.category_id,c.name AS category_name,p.cost_price,p.selling_price,p.stock_qty,p.reorder_point,p.brand,p.is_serialized,p.is_published FROM products p LEFT JOIN categories c ON c.id=p.category_id AND c.business_id=p.business_id WHERE p.business_id=? AND (? = \'%%\' OR p.name ILIKE ? OR COALESCE(p.sku,\'\') ILIKE ? OR COALESCE(p.barcode,\'\') ILIKE ?) ORDER BY p.name LIMIT 500');
    $stmt->execute([$businessId, $query, $query, $query, $query]);
    Response::ok($stmt->fetchAll());
}
if ($action === 'adjust_stock') {
    $id=filter_var($input['id']??null, FILTER_VALIDATE_INT);
    $delta=filter_var($input['quantity_change']??null, FILTER_VALIDATE_INT);
    $note=trim($input['note']??'');
    if (!$id || !$delta || strlen($note)>500) Response::error('Choose a product and enter a non-zero quantity change with a short reason');
    $db->beginTransaction();
    try {
        $q=$db->prepare('SELECT id,stock_qty FROM products WHERE id=? AND business_id=? FOR UPDATE');
        $q->execute([$id, $businessId]);
        $old=$q->fetch();
        if(!$old) {
            $db->rollBack();
            Response::error('Product not found', 404);
        }
        $next=(int)$old['stock_qty']+$delta;
        if($next<0) {
            $db->rollBack();
            Response::error('Stock cannot be reduced below zero');
        }
        $db->prepare('UPDATE products SET stock_qty=? WHERE id=? AND business_id=?')->execute([$next, $id, $businessId]);
        $db->prepare("INSERT INTO stock_movements(business_id,product_id,qty_change,reason,note,user_id) VALUES(?,?,?,'adjustment',?,?)")->execute([$businessId, $id, $delta, $note, $user['id']]);
        Audit::record($db, $businessId, $user['id'], 'stock_adjusted', 'products', $id, ['stock_qty'=>(int)$old['stock_qty']], ['stock_qty'=>$next, 'reason'=>$note]);
        $db->commit();
        Response::ok(['id'=>$id, 'stock_qty'=>$next]);
    }
    catch(Throwable $e) {
        if($db->inTransaction())$db->rollBack();
        throw $e;
    }
}
$id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
$sku = trim($input['sku'] ?? '');
$name=trim($input['name']??'');
$category=($input['category_id']??'')===''?null:filter_var($input['category_id'], FILTER_VALIDATE_INT);
$cost=$input['cost_price']??'0';
$price=$input['selling_price']??'0';
$qty=filter_var($input['stock_qty']??0, FILTER_VALIDATE_INT);
$reorder=filter_var($input['reorder_point']??0, FILTER_VALIDATE_INT);
if($name===''||strlen($name)>180||strlen($sku)>80||!is_numeric($cost)||!is_numeric($price)||(float)$cost<0||(float)$price<0||$qty===false||$qty<0||$reorder===false||$reorder<0||($category!==null&&$category===false))Response::error('Enter a product name and valid prices, category, and whole-number stock quantities');
if($category!==null) {
    $c=$db->prepare('SELECT 1 FROM categories WHERE id=? AND business_id=?');
    $c->execute([$category, $businessId]);
    if(!$c->fetchColumn())Response::error('Category not found');
}
if($method==='POST') {
    $db->beginTransaction();
    try {
        $stmt=$db->prepare('INSERT INTO products(business_id,category_id,sku,name,cost_price,selling_price,stock_qty,reorder_point) VALUES(?,?,?,?,?,?,?,?) RETURNING id,sku,name');
        $stmt->execute([$businessId, $category, $sku?:null, $name, $cost, $price, $qty, $reorder]);
        $p=$stmt->fetch();
        if($qty>0)$db->prepare("INSERT INTO stock_movements(business_id,product_id,qty_change,reason,note,user_id) VALUES(?,?,?,'adjustment','Opening stock',?)")->execute([$businessId, $p['id'], $qty, $user['id']]);
        Audit::record($db, $businessId, $user['id'], 'product_created', 'products', $p['id'], null, $p);
        $db->commit();
        Response::ok($p, 201);
    }
    catch(Throwable $e) {
        if($db->inTransaction())$db->rollBack();
        throw $e;
    }
}
if(!$id)Response::error('Product ID is required');
$db->beginTransaction();
try {
    $q=$db->prepare('SELECT id,sku,name,cost_price,selling_price,stock_qty,reorder_point,category_id FROM products WHERE id=? AND business_id=? FOR UPDATE');
    $q->execute([$id, $businessId]);
    $old=$q->fetch();
    if(!$old) {
        $db->rollBack();
        Response::error('Product not found', 404);
    }
    $delta=(int)$qty-(int)$old['stock_qty'];
    $db->prepare('UPDATE products SET category_id=?,sku=?,name=?,cost_price=?,selling_price=?,stock_qty=?,reorder_point=? WHERE id=? AND business_id=?')->execute([$category, $sku?:null, $name, $cost, $price, $qty, $reorder, $id, $businessId]);
    if($delta!==0)$db->prepare("INSERT INTO stock_movements(business_id,product_id,qty_change,reason,note,user_id) VALUES(?,?,?,'adjustment','Inventory form adjustment',?)")->execute([$businessId, $id, $delta, $user['id']]);
    Audit::record($db, $businessId, $user['id'], 'product_updated', 'products', $id, $old, ['name'=>$name, 'sku'=>$sku, 'selling_price'=>$price, 'stock_qty'=>$qty]);
    $db->commit();
    Response::ok(['id'=>$id, 'name'=>$name]);
}
catch(Throwable $e) {
    if($db->inTransaction())$db->rollBack();
    throw $e;
}
