const PHONE_FORMAT_ERROR = 'Enter a Philippine mobile number as 09XXXXXXXXX or +639XXXXXXXXX.';

function isValidPhonePart(value) {
  const phone = value.trim();
  if (!/^\+?[0-9][0-9().\s-]*$/.test(phone)) return false;

  const digits = phone.replace(/\D/g, '');
  const localFormat = !phone.startsWith('+') && /^09\d{9}$/.test(digits);
  const internationalFormat = phone.startsWith('+') && /^639\d{9}$/.test(digits);
  return localFormat || internationalFormat;
}

export function phoneValidationMessage(value, { allowMultiple = false } = {}) {
  const phone = String(value ?? '').trim();
  if (!phone) return '';

  const numbers = allowMultiple ? phone.split('/') : [phone];
  if (numbers.length > (allowMultiple ? 2 : 1) || numbers.some((number) => !isValidPhonePart(number))) {
    return allowMultiple
      ? 'Enter one or two Philippine mobile numbers as 09XXXXXXXXX or +639XXXXXXXXX, separated by a slash.'
      : PHONE_FORMAT_ERROR;
  }
  return '';
}

export function attachPhoneValidation(input, options = {}) {
  const updateValidity = () => input.setCustomValidity(phoneValidationMessage(input.value, options));
  input.addEventListener('input', updateValidity);
  input.addEventListener('blur', updateValidity);
  updateValidity();
  return updateValidity;
}
