<?php

/**
 * Checks a Philippine mobile number's format. This does not verify assignment.
 * Business profiles may store up to two numbers separated by a slash.
 */
function isValidPhoneNumber($value, $allowMultiple = false)
{
    if (!is_string($value) || trim($value) === '' || strlen($value) > 40) {
        return false;
    }

    $numbers = $allowMultiple ? explode('/', $value) : [$value];
    if (count($numbers) > ($allowMultiple ? 2 : 1)) {
        return false;
    }

    foreach ($numbers as $number) {
        $number = trim($number);
        if (!preg_match('/^\+?[0-9][0-9().\s-]*$/D', $number)) {
            return false;
        }

        $digits = preg_replace('/\D/', '', $number);
        $localFormat = $number[0] !== '+' && preg_match('/^09\d{9}$/D', $digits);
        $internationalFormat = $number[0] === '+' && preg_match('/^639\d{9}$/D', $digits);
        if (!$localFormat && !$internationalFormat) {
            return false;
        }
    }

    return true;
}

