import { apiGet } from '../api.js';
import { revealOnScroll } from '../reveal.js';
import { el, formatDate, setStatus } from './common.js';

revealOnScroll('.warranty-coverage-card .service-card-icon');

const form = document.querySelector('#warranty-form');
const status = document.querySelector('#warranty-status');
const results = document.querySelector('#warranty-results');
const typeSelect = form.elements.lookup_type;
const input = form.elements.lookup_value;
const lookupLabel = document.querySelector('#lookup-label');
const STATUS_TEXT = { active: 'Covered', expired: 'Expired', not_started: 'Not started yet' };

// Match the input's label and hint to the chosen kind of number.
const LOOKUP_HINTS = {
  imei: { label: 'IMEI or serial number', placeholder: '15-digit IMEI (dial *#06# to see it) or serial number' },
  receipt_no: { label: 'Receipt number', placeholder: 'Printed at the top of your receipt, e.g. OR-000123' },
};

typeSelect.addEventListener('change', () => {
  const hint = LOOKUP_HINTS[typeSelect.value];
  lookupLabel.textContent = hint.label;
  input.placeholder = hint.placeholder;
});

// Only show the server's own wording for problems the customer can fix (a bad number or
// too many tries). Network and server failures get a plain message instead.
function lookupErrorMessage(error) {
  if (error.status === 404) return 'No warranty record found. Please check the number and try again.';
  if (error.status === 400 || error.status === 429) return error.message;
  return 'We could not check your warranty right now. Please try again, or contact us.';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const type = typeSelect.value;
  const value = input.value.trim();
  results.replaceChildren();
  document.querySelector('#warranty-examples').hidden = true;
  if (!value) {
    setStatus(status, 'Please enter your IMEI, serial number, or receipt number.', 'error');
    return;
  }
  setStatus(status, 'Checking…');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await apiGet('warranty.php?' + new URLSearchParams({ [type]: value }));
    setStatus(status, '');
    results.replaceChildren(...data.warranties.map((warranty) => {
      const card = el('article', 'warranty-result is-' + warranty.status);
      card.append(
        el('h3', '', STATUS_TEXT[warranty.status] || warranty.status),
        el('p', '', (warranty.coverage || (warranty.source_type === 'repair' ? 'Repair warranty' : 'Product warranty')) + ' · ' + formatDate(warranty.starts_on) + ' to ' + formatDate(warranty.ends_on) + '.'),
      );
      if (warranty.status === 'active') card.append(el('p', '', 'Bring the item and your receipt to the store, or contact us to start a claim.'));
      return card;
    }));
  } catch (error) {
    setStatus(status, lookupErrorMessage(error), error.status === 404 ? 'not-found' : 'error');
  } finally {
    button.disabled = false;
  }
});
