import { apiGet, requireUser } from '../api.js';
import { formatPeso, formatDateTime, paymentLabel, statusLabel } from './format.js';
import { showMessage, showStatus, createCell, createButton, createEmptyRow } from './ui-helpers.js';

const user = await requireUser();
document.querySelector("#cash-summary-link").hidden = !["owner", "manager"].includes(user?.role);

const form = document.querySelector('#filter-form');
const fromInput = document.querySelector('#from-date');
const toInput = document.querySelector('#to-date');
const searchInput = document.querySelector('#receipt-search');
const statusSelect = document.querySelector('#status-filter');
const rows = document.querySelector('#history-rows');
const message = document.querySelector('#history-message');
const summary = document.querySelector('#history-summary');

function isoDate(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function setDefaultRange() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 30);
  fromInput.value = isoDate(start);
  toInput.value = isoDate(today);
}

function renderSales(sales) {
  rows.replaceChildren();

  if (sales.length === 0) {
    rows.append(createEmptyRow(8, 'No sales match these filters.'));
    return;
  }

  sales.forEach(function (sale) {
    const row = document.createElement('tr');
    const methods = String(sale.payment_methods || '')
      .split(',')
      .map((method) => paymentLabel(method.trim()))
      .filter((label) => label !== '—')
      .join(', ');

    const openButton = createButton('Receipt');
    openButton.setAttribute('aria-label', 'Open receipt ' + sale.receipt_no);
    openButton.addEventListener('click', function () {
      window.location.href = 'receipt.html?id=' + encodeURIComponent(sale.id);
    });
    const actionCell = document.createElement('td');
    actionCell.append(openButton);

    row.append(
      createCell(sale.receipt_no),
      createCell(formatDateTime(sale.created_at)),
      createCell(sale.cashier_name, 'col-wide'),
      createCell(sale.item_count, 'numeric col-wide'),
      createCell(methods, 'col-wide'),
      createCell(formatPeso(sale.total), 'numeric'),
      createCell(statusLabel(sale.status)),
      actionCell
    );
    rows.append(row);
  });
}

async function loadSales() {
  const query = new URLSearchParams({ view: 'history', from: fromInput.value, to: toInput.value });
  if (searchInput.value.trim() !== '') query.set('q', searchInput.value.trim());
  if (statusSelect.value !== '') query.set('status', statusSelect.value);

  showStatus(message, 'Loading sales…');
  summary.textContent = '';

  try {
    const data = await apiGet('sales.php?' + query);
    const sales = data.sales || [];
    renderSales(sales);

    const completed = sales.filter((sale) => sale.status === 'completed');
    const total = completed.reduce((sum, sale) => sum + Math.round(Number(sale.total) * 100), 0);
    showStatus(message, sales.length + (sales.length === 1 ? ' transaction.' : ' transactions.'));
    summary.textContent = completed.length > 0
      ? 'Completed sales in this range: ' + formatPeso(total / 100) + (sales.length >= 300 ? ' (first 300 shown)' : '')
      : '';
  } catch (error) {
    rows.replaceChildren();
    showMessage(message, 'Could not load sales. ' + error.message, true);
  }
}

form.addEventListener('submit', function (event) {
  event.preventDefault();
  if (fromInput.value && toInput.value && fromInput.value > toInput.value) {
    showMessage(message, 'The start date must be on or before the end date.', true);
    return;
  }
  loadSales();
});

if (user) {
  setDefaultRange();
  loadSales();
}
