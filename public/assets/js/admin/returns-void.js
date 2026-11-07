import { apiGet, requireUser } from '../api.js';
import { formatPeso, statusLabel } from './format.js';
import { showMessage, showStatus } from './ui-helpers.js';

const user = await requireUser();
const saleId = new URLSearchParams(window.location.search).get('id');
const message = document.querySelector('#void-message');
const form = document.querySelector('#void-form');
const reason = document.querySelector('#void-reason');
const draft = document.querySelector('#void-draft');

// Keep void reasons local until the approval workflow is connected.
form.addEventListener('submit', function (event) {
  event.preventDefault();

  const draftReason = reason.value.trim();

  if (!draftReason) {
    showMessage(draft, 'Enter a reason for the void.', true);
    return;
  }

  showStatus(draft, 'Draft reason: ' + draftReason);
});

reason.addEventListener('input', () => showStatus(draft, ''));

async function loadSale() {
  if (!saleId || !/^[1-9]\d*$/.test(saleId)) {
    showStatus(message, 'Open a receipt from Sales History, then select Review void.');
    return;
  }

  showStatus(message, 'Loading sale…');

  try {
    const { sale } = await apiGet('sales.php?view=receipt&id=' + encodeURIComponent(saleId));
    document.querySelector('#void-receipt').textContent = sale.receipt_no;
    document.querySelector('#void-sale-summary').textContent =
      statusLabel(sale.status) + ' · ' + formatPeso(sale.total);
    document.querySelector('#void-receipt-link').href =
      'receipt.html?id=' + encodeURIComponent(saleId);
    document.querySelector('#void-sale').hidden = false;

    if (sale.status !== 'completed') {
      showStatus(message, 'Only completed sales can be reviewed for a full void.');
      return;
    }

    form.hidden = false;
    showStatus(message, '');
  } catch (error) {
    showMessage(message, 'Could not load the sale. ' + error.message, true);
  }
}

if (user) {
  await loadSale();
}