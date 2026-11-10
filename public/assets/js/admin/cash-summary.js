import { apiGet, requireUser } from '../api.js';
import { formatPeso } from './format.js';
import { showMessage, showStatus } from './ui-helpers.js';

const user = await requireUser();
const dateForm = document.querySelector('#cash-date-form');
const dateInput = document.querySelector('#cash-date');
const summary = document.querySelector('#cash-summary');
const message = document.querySelector('#cash-message');
const counted = document.querySelector('#cash-counted');
const difference = document.querySelector('#cash-difference');
let expectedCents = 0;
let requestNumber = 0;

async function loadSummary(date) {
  const request = ++requestNumber;
  summary.hidden = true;
  showStatus(message, 'Loading cash summary…');

  const query = new URLSearchParams({ view: 'cash_summary' });
  if (date) query.set('date', date);

  try {
    const data = await apiGet('sales.php?' + query);
    if (request !== requestNumber) return;

    dateInput.value = data.date;
    expectedCents = Math.round(Number(data.expected_cash) * 100);
    document.querySelector('#cash-sale-count').textContent = data.sale_count;
    document.querySelector('#cash-sales-total').textContent = formatPeso(data.sales_total);
    document.querySelector('#cash-expected').textContent = formatPeso(data.expected_cash);
    counted.value = '';
    showStatus(difference, '');
    summary.hidden = false;
    showStatus(message, Number(data.sale_count) === 0 ? 'No completed sales on this date.' : '');
  } catch (error) {
    if (request !== requestNumber) return;
    showMessage(message, 'Could not load the cash summary. ' + error.message, true);
  }
}

counted.addEventListener('input', function () {
  if (!counted.validity.valid) {
    showStatus(difference, 'Enter a nonnegative amount with at most two decimal places.');
    return;
  }

  if (counted.value === '') {
    showStatus(difference, '');
    return;
  }

  // Compare centavos so a matching cash count is not shown as a rounding difference.
  const delta = Math.round(Number(counted.value) * 100) - expectedCents;
  const result = delta === 0 ? 'Cash count matches.'
    : (delta < 0 ? 'Cash short: ' : 'Cash over: ') + formatPeso(Math.abs(delta) / 100);
  showStatus(difference, result);
});

dateForm.addEventListener('submit', function (event) {
  event.preventDefault();
  loadSummary(dateInput.value);
});

if (user && ['owner', 'manager'].includes(user.role)) {
  dateForm.hidden = false;
  await loadSummary();
} else if (user) {
  showMessage(message, 'Only owners and managers can view the cash summary.', true);
}
