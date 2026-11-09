// Small helpers shared by public page scripts.

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' });

export function formatPeso(value) {
  const number = Number(value);
  return Number.isFinite(number) ? peso.format(number) : '';
}

export function formatDate(value) {
  if (!value) return '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00') : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateFormat.format(date);
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : dateTimeFormat.format(date);
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function setStatus(element, text, kind = '') {
  element.textContent = text;
  if (kind) element.dataset.kind = kind;
  else delete element.dataset.kind;
}

// Opens the floating chat panel (mounted by chatbot.js through nav.js).
export function openChat() {
  const launcher = document.querySelector('.ai-launcher');
  if (launcher && launcher.getAttribute('aria-expanded') !== 'true') launcher.click();
}

export function mapLink(address) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address || 'Marymart Mall Iloilo City');
}
