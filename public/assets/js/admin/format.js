// Shared display formatting for admin screens. Values from the API arrive as strings.

const pesoFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const dateTimeFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium' });

const PAYMENT_LABELS = { cash: 'Cash', gcash: 'GCash', maya: 'Maya', card: 'Card', bank: 'Bank transfer' };

export function formatPeso(amount) {
  const value = Number(amount);
  return Number.isFinite(value) ? pesoFormat.format(value) : '—';
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateTimeFormat.format(date);
}

export function formatDate(value) {
  if (!value) return '—';
  // Plain YYYY-MM-DD dates are read as local dates so they do not shift a day.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00') : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateFormat.format(date);
}

export function paymentLabel(method) {
  return PAYMENT_LABELS[method] || String(method || '—');
}

// "waiting_parts" -> "Waiting parts"
export function statusLabel(status) {
  const text = String(status || '').replace(/_/g, ' ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '—';
}
