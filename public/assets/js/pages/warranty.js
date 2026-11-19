import { apiGet } from '../api.js';
import { el, formatDate, setStatus } from './common.js';

const form = document.querySelector('#warranty-form');
const status = document.querySelector('#warranty-status');
const results = document.querySelector('#warranty-results');
const typeSelect = form.elements.lookup_type;
const input = form.elements.lookup_value;
const STATUS_TEXT = { active: 'Covered', expired: 'Expired', not_started: 'Not started yet' };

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
    setStatus(status, error.status === 404 ? 'No warranty record found. Please check the number and try again.' : error.message, error.status === 404 ? 'not-found' : 'error');
  } finally {
    button.disabled = false;
  }
});
