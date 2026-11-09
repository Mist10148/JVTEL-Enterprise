import { apiGet, requireUser } from '../api.js';
import { formatPeso, formatDateTime, paymentLabel, statusLabel } from './format.js';
import { showMessage, showStatus, createCell } from './ui-helpers.js';

const user = await requireUser();

const params = new URLSearchParams(window.location.search);
const saleId = params.get('id');
const message = document.querySelector('#receipt-message');
const receipt = document.querySelector('#receipt');
const printButton = document.querySelector('#print-receipt');

function setText(selector, value) {
  document.querySelector(selector).textContent = value === null || value === undefined || value === '' ? '—' : String(value);
}

function render(data) {
  const { business, sale, items, payments } = data;

  if (business) {
    setText('#receipt-business', business.name);
    setText('#receipt-address', business.address || '');
    setText('#receipt-phone', business.phone || '');
  }

  setText('#receipt-no', sale.receipt_no);
  setText('#receipt-date', formatDateTime(sale.created_at));
  setText('#receipt-cashier', sale.cashier_name);
  setText('#receipt-customer', sale.customer_name || 'Walk-in');
  setText('#receipt-status', statusLabel(sale.status));

  const body = document.querySelector('#receipt-items');
  body.replaceChildren(...items.map(function (item) {
    const row = document.createElement('tr');
    row.append(
      createCell(item.name),
      createCell(item.qty, 'numeric'),
      createCell(formatPeso(item.unit_price), 'numeric'),
      createCell(formatPeso(item.line_total), 'numeric')
    );
    return row;
  }));

  setText('#receipt-subtotal', formatPeso(sale.subtotal));
  setText('#receipt-discount', Number(sale.discount) > 0 ? '−' + formatPeso(sale.discount) : formatPeso(0));
  setText('#receipt-tax', formatPeso(sale.tax));
  setText('#receipt-total', formatPeso(sale.total));

  const list = document.querySelector('#receipt-payments');
  list.replaceChildren(...payments.map(function (payment) {
    const entry = document.createElement('li');
    const reference = payment.reference ? ' · Ref ' + payment.reference : '';
    entry.textContent = paymentLabel(payment.method) + ': ' + formatPeso(payment.amount) + reference;
    return entry;
  }));

  document.title = 'Receipt ' + sale.receipt_no + ' | JVTEL Enterprise';
  receipt.hidden = false;
  printButton.disabled = false;
  const reviewVoid = document.querySelector('#review-void');
  reviewVoid.href = 'returns-void.html?id=' + encodeURIComponent(saleId);
  reviewVoid.hidden = sale.status !== 'completed';
}

async function loadReceipt() {
  if (!saleId || !/^\d+$/.test(saleId)) {
    showMessage(message, 'No receipt was selected. Open one from Sales History.', true);
    return;
  }

  try {
    const data = await apiGet('sales.php?view=receipt&id=' + encodeURIComponent(saleId));
    render(data);
    if (params.get('new') === '1') {
      showMessage(message, 'Sale recorded. Print the receipt or start a new sale.');
    } else {
      showStatus(message, '');
    }
  } catch (error) {
    showMessage(message, 'Could not load the receipt. ' + error.message, true);
  }
}

printButton.addEventListener('click', () => window.print());

if (user) {
  loadReceipt();
}
