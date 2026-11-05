import { apiGet } from '../api.js';
import { el, formatDate, setStatus } from './common.js';

const form = document.querySelector('#warranty-form');
const status = document.querySelector('#warranty-status');
const results = document.querySelector('#warranty-results');
const STATUS_TEXT = { active: 'Active', expired: 'Expired', not_started: 'Not started yet' };

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const type = form.elements.lookup_type.value;
  const value = form.elements.lookup_value.value.trim();
  results.replaceChildren();
  if (!value) {
    setStatus(status, 'Enter your IMEI/serial number or receipt number.', 'error');
    return;
  }
  setStatus(status, 'Checking…');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await apiGet('warranty.php?' + new URLSearchParams({ [type]: value }));
    setStatus(status, '');
    results.replaceChildren(
      ...data.warranties.map((warranty) => {
        const card = el('article', 'card result-card');
        const pill = el('span', 'status-pill ' + (warranty.status === 'active' ? 'is-good' : warranty.status === 'expired' ? 'is-bad' : ''), STATUS_TEXT[warranty.status] || warranty.status);
        card.append(
          pill,
          el('h3', '', warranty.coverage || (warranty.source_type === 'repair' ? 'Repair warranty' : 'Product warranty')),
          el('p', 'muted', 'Covered from ' + formatDate(warranty.starts_on) + ' to ' + formatDate(warranty.ends_on) + '.'),
        );
        if (warranty.status === 'active') {
          card.append(el('p', '', 'Bring the item and your receipt to the store, or contact us to start a claim.'));
        }
        return card;
      }),
    );
  } catch (error) {
    setStatus(status, error.status === 404 ? 'No warranty was found for that number. Check it and try again, or contact us.' : error.message, 'error');
  } finally {
    button.disabled = false;
  }
});
