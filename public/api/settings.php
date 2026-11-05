<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET', 'PUT']);
$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireFeature('settings', $method==='GET'?'view':'edit');
$db=Database::connect();
$businessId=(int)$user['business_id'];
if($method==='GET') {
    $q=$db->prepare('SELECT id,name,tagline,phone,email,address,hours,vat_registered FROM businesses WHERE id=?');
    $q->execute([$businessId]);
    $business=$q->fetch();
    if(!$business)Response::error('Business was not found', 404);
    $s=$db->prepare("SELECT value FROM settings WHERE business_id=? AND key='checkout'");
    $s->execute([$businessId]);
    $defaults=$s->fetchColumn();
    Response::ok(['business'=>$business, 'checkout'=>$defaults?json_decode($defaults, true):['tax_rate'=>0, 'tax_enabled'=>false]]);
}
Auth::checkCsrf();
$in=Response::readJson();
$action=$in['action']??'';
$db->beginTransaction();
try {
    if($action==='profile') {
        $name=trim($in['name']??'');
        $tagline=trim($in['tagline']??'');
        $phone=trim($in['phone']??'');
        $email=trim($in['email']??'');
        $address=trim($in['address']??'');
        $hours=trim($in['hours']??'');
        if($name===''||strlen($name)>160||strlen($tagline)>250||strlen($phone)>40||strlen($email)>254||($email!==''&&!filter_var($email, FILTER_VALIDATE_EMAIL))||strlen($address)>500||strlen($hours)>1000)Response::error('Check the business profile fields and try again');
        $q=$db->prepare('UPDATE businesses SET name=?,tagline=?,phone=?,email=?,address=?,hours=? WHERE id=?');
        $q->execute([$name, $tagline?:null, $phone?:null, $email?:null, $address?:null, $hours?:null, $businessId]);
        Audit::record($db, $businessId, $user['id'], 'business_profile_updated', 'businesses', $businessId, null, ['name'=>$name]);
        $db->commit();
        Response::ok(['saved'=>true]);
    }
    if($action==='checkout') {
        $rate=$in['tax_rate']??null;
        $taxEnabled=filter_var($in['tax_enabled']??false, FILTER_VALIDATE_BOOLEAN);
        $vat=filter_var($in['vat_registered']??false, FILTER_VALIDATE_BOOLEAN);
        if(!is_numeric($rate)||(float)$rate<0||(float)$rate>100)Response::error('Tax rate must be between 0 and 100');
        $value=json_encode(['tax_rate'=>(float)$rate, 'tax_enabled'=>$taxEnabled]);
        $q=$db->prepare("INSERT INTO settings(business_id,key,value) VALUES(?,'checkout',?::jsonb) ON CONFLICT(business_id,key) DO UPDATE SET value=excluded.value,updated_at=now()");
        $q->execute([$businessId, $value]);
        $db->prepare('UPDATE businesses SET vat_registered=? WHERE id=?')->execute([Database::bool($vat), $businessId]);
        Audit::record($db, $businessId, $user['id'], 'checkout_defaults_updated', 'settings', null, null, ['tax_rate'=>(float)$rate, 'tax_enabled'=>$taxEnabled, 'vat_registered'=>$vat]);
        $db->commit();
        Response::ok(['saved'=>true]);
    }
    $db->rollBack();
    Response::error('Unknown settings action');
}
catch(Throwable $e) {
    if($db->inTransaction())$db->rollBack();
    throw $e;
}
