<?php
require_once __DIR__ . '/../../src/bootstrap.php';
Response::allowMethods(['GET', 'PUT']);
const MESSENGER_HOSTS = ['m.me', 'www.messenger.com', 'messenger.com'];
const FACEBOOK_HOSTS = ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com'];

$method=$_SERVER['REQUEST_METHOD'];
$user=Auth::requireRole(['owner']);
$db=Database::connect();
$businessId=(int)$user['business_id'];
if($method==='GET') {
    $q=$db->prepare('SELECT id,name,tagline,phone,email,address,hours,messenger_url,facebook_url,vat_registered FROM businesses WHERE id=?');
    $q->execute([$businessId]);
    $business=$q->fetch();
    if(!$business)Response::error('Business was not found', 404);

    // Older seed data may contain bare platform URLs.
    $business['messenger_url'] = validSocialLink($business['messenger_url'], MESSENGER_HOSTS)
        ? $business['messenger_url'] : null;
    $business['facebook_url'] = validSocialLink($business['facebook_url'], FACEBOOK_HOSTS)
        ? $business['facebook_url'] : null;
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
        if($name===''||strlen($name)>160||strlen($tagline)>250||($phone!==''&&!isValidPhoneNumber($phone, true))||strlen($email)>254||($email!==''&&!filter_var($email, FILTER_VALIDATE_EMAIL))||strlen($address)>500||strlen($hours)>1000)Response::error('Check the business profile fields and try again');
        $messenger = readSocialLink($in, 'messenger_url', MESSENGER_HOSTS, 'Messenger');
        $facebook = readSocialLink($in, 'facebook_url', FACEBOOK_HOSTS, 'Facebook');

        // Keep the old values for the audit log (PRD US-03).
        $oldProfile = $db->prepare('SELECT name, tagline, phone, email, address, hours, messenger_url, facebook_url FROM businesses WHERE id=?');
        $oldProfile->execute([$businessId]);
        $oldProfile = $oldProfile->fetch() ?: null;

        // A blank field clears the link. Older clients may omit both fields.
        $q = $db->prepare('UPDATE businesses SET name=?, tagline=?, phone=?, email=?, address=?, hours=?,
            messenger_url=CASE WHEN ?::boolean THEN ? ELSE messenger_url END,
            facebook_url=CASE WHEN ?::boolean THEN ? ELSE facebook_url END
            WHERE id=?');
        $q->execute([
            $name, $tagline ?: null, $phone ?: null, $email ?: null, $address ?: null, $hours ?: null,
            Database::bool(array_key_exists('messenger_url', $in)), $messenger,
            Database::bool(array_key_exists('facebook_url', $in)), $facebook, $businessId,
        ]);
        Audit::record($db, $businessId, $user['id'], 'business_profile_updated', 'businesses', $businessId, $oldProfile, [
            'name'=>$name, 'tagline'=>$tagline ?: null, 'phone'=>$phone ?: null, 'email'=>$email ?: null,
            'address'=>$address ?: null, 'hours'=>$hours ?: null,
        ]);
        $db->commit();
        Response::ok(['saved'=>true]);
    }
    if($action==='checkout') {
        $rate=$in['tax_rate']??null;
        $taxEnabled=filter_var($in['tax_enabled']??false, FILTER_VALIDATE_BOOLEAN);
        $vat=filter_var($in['vat_registered']??false, FILTER_VALIDATE_BOOLEAN);
        if(!is_numeric($rate)||(float)$rate<0||(float)$rate>100)Response::error('Tax rate must be between 0 and 100');
        $value=json_encode(['tax_rate'=>(float)$rate, 'tax_enabled'=>$taxEnabled]);
        // Keep the old values for the audit log (PRD US-03).
        $oldCheckout = $db->prepare("SELECT s.value, b.vat_registered FROM businesses b
            LEFT JOIN settings s ON s.business_id=b.id AND s.key='checkout' WHERE b.id=?");
        $oldCheckout->execute([$businessId]);
        $oldRow = $oldCheckout->fetch();
        $oldCheckout = $oldRow ? [
            'checkout'=>$oldRow['value'] ? json_decode($oldRow['value'], true) : null,
            'vat_registered'=>Auth::boolValue($oldRow['vat_registered']),
        ] : null;
        $q=$db->prepare("INSERT INTO settings(business_id,key,value) VALUES(?,'checkout',?::jsonb) ON CONFLICT(business_id,key) DO UPDATE SET value=excluded.value,updated_at=now()");
        $q->execute([$businessId, $value]);
        $db->prepare('UPDATE businesses SET vat_registered=? WHERE id=?')->execute([Database::bool($vat), $businessId]);
        Audit::record($db, $businessId, $user['id'], 'checkout_defaults_updated', 'settings', null, $oldCheckout, ['tax_rate'=>(float)$rate, 'tax_enabled'=>$taxEnabled, 'vat_registered'=>$vat]);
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


function readSocialLink($input, $key, $hosts, $label)
{
    $value = $input[$key] ?? '';

    if (is_string($value)) {
        $value = trim($value);
        if ($value === '') {
            return null;
        }
        if (validSocialLink($value, $hosts)) {
            return $value;
        }
    }

    Response::error('Enter a valid HTTPS ' . $label . ' page link');
}

function validSocialLink($value, $hosts)
{
    if (!is_string($value) || strlen($value) > 500 || !filter_var($value, FILTER_VALIDATE_URL)) {
        return false;
    }

    $parts = parse_url($value);
    return strtolower($parts['scheme'] ?? '') === 'https'
        && in_array(strtolower($parts['host'] ?? ''), $hosts, true)
        && trim($parts['path'] ?? '', '/') !== ''
        && !isset($parts['user'])
        && !isset($parts['port']);
}
