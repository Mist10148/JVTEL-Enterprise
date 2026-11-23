<?php

// Money helpers shared by checkout and the product form, so a price the
// inventory screen accepts is always a price the POS can sell.

// Converts a peso amount to whole centavos. Returns null for anything that is not
// a number with at most two decimal places, so 50.004 can never slip through.
function moneyToCents($value)
{
    if (is_int($value)) {
        return $value * 100;
    }

    if (is_float($value)) {
        $value = (string) $value;
    }

    if (!is_string($value) || !preg_match('/^-?\d{1,9}(\.\d{1,2})?$/', trim($value))) {
        return null;
    }

    $parts = explode('.', trim($value)) + [1 => '0'];
    $sign = str_starts_with($parts[0], '-') ? -1 : 1;
    $whole = abs((int) $parts[0]);
    $fraction = (int) str_pad($parts[1], 2, '0');

    return $sign * ($whole * 100 + $fraction);
}

function centsToMoney($cents)
{
    return number_format($cents / 100, 2, '.', '');
}
