import { formatPeso, formatDateTime, paymentLabel, statusLabel } from './format.js';
import { showMessage, showStatus, createCell } from './ui-helpers.js';

export async function mountPage(root, { apiGet, user, url }) {
  const params = url.searchParams;
  const saleId = params.get('id');
  const message = root.querySelector('#receipt-message');
  const receipt = root.querySelector('#receipt');
  const printButton = root.querySelector('#print-receipt');

  function setText(selector, value) {
    root.querySelector(selector).textContent = value === null || value === undefined || value === '' ? '—' : String(value);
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

    const body = root.querySelector('#receipt-items');
    body.replaceChildren(...items.map(function (item) {
      const row = document.createElement('tr');
      row.append(
        createCell(item.name),
        createCell(item.qty, 'num'),
        createCell(formatPeso(item.unit_price), 'num'),
        createCell(formatPeso(item.line_total), 'num')
      );
      return row;
    }));

    setText('#receipt-subtotal', formatPeso(sale.subtotal));
    setText('#receipt-discount', Number(sale.discount) > 0 ? '−' + formatPeso(sale.discount) : formatPeso(0));
    setText('#receipt-tax', formatPeso(sale.tax));
    setText('#receipt-total', formatPeso(sale.total));

    const list = root.querySelector('#receipt-payments');
    list.replaceChildren(...payments.map(function (payment) {
      // "GCash · ref 7012…" on the left, amount on the right
      const entry = document.createElement('li');
      const method = document.createElement('span');
      const reference = payment.reference ? ' · ref ' + payment.reference : '';
      method.textContent = paymentLabel(payment.method) + reference;
      const amount = document.createElement('span');
      amount.textContent = formatPeso(payment.amount);
      entry.append(method, amount);
      return entry;
    }));

    root.dataset.pageTitle = 'Receipt ' + sale.receipt_no + ' | JVTEL Enterprise';
    receipt.hidden = false;
    printButton.disabled = false;
  }

  async function loadReceipt() {
    if (!saleId || !/^\d+$/.test(saleId)) {
      showMessage(message, 'No receipt was selected. Complete a sale in POS or open one from a customer\'s history.', true);
      return;
    }

    try {
      const data = await apiGet('sales.php?view=receipt&id=' + encodeURIComponent(saleId));
      render(data);
      if (params.get('new') === '1') {
        showMessage(message, 'Sale recorded. Print the receipt or start a new sale.');
        // Drop ?new=1 so a reload doesn't repeat "Sale recorded", only while this receipt is open
        if (window.location.href === url.href) {
          const cleanUrl = new URL(url);
          cleanUrl.searchParams.delete('new');
          history.replaceState(history.state, '', cleanUrl);
        }
      } else {
        showStatus(message, '');
      }
    } catch (error) {
      showMessage(message, 'Could not load the receipt. ' + error.message, true);
    }
  }

  printButton.addEventListener('click', () => window.print());

  if (user) {
    await loadReceipt();
  }
}
