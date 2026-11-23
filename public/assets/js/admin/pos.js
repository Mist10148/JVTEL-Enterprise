import { apiPost } from '../api.js';
import { formatPeso, paymentLabel } from './format.js';
import { showMessage, showStatus, createCell, createButton, createEmptyRow, debounce } from './ui-helpers.js';
import { mountCustomerPickers } from './customer-picker.js';

export async function mountPage(root, { apiGet }) {
  mountCustomerPickers(root, apiGet);

  // JVTEL accepts cash and GCash. Replaced by the methods enabled in Settings once the catalog loads.
  let PAYMENT_METHODS = ['cash', 'gcash'];
  const MAX_PAYMENTS = 10;

  const searchInput = root.querySelector('#product-search');
  const discountInput = root.querySelector('#discount');
  const catalogRows = root.querySelector('#catalog-rows');
  const cartRows = root.querySelector('#cart-rows');
  const paymentRows = root.querySelector('#payment-rows');
  const productMessage = root.querySelector('#product-message');
  const saleMessage = root.querySelector('#sale-message');
  const balanceMessage = root.querySelector('#payment-balance');
  const completeButton = root.querySelector('#complete-sale');
  const addPaymentButton = root.querySelector('#add-payment');

  // Key cart entries by product ID so adding the same product increases its quantity.
  const cart = new Map();
  const paymentLines = [{ method: 'cash', amount: '', reference: '' }];
  let isSubmitting = false;
  let catalogReady = false;
  let catalogRequest = 0;
  let taxSettings = { tax_enabled: false, tax_rate: 0 };

  // Only gadgets have their stock counted; other products have no quantity limit.
  function isTracked(product) {
    return product.track_stock === undefined || product.track_stock === true || product.track_stock === 't';
  }

  function stockLimit(product) {
    return isTracked(product) ? Number(product.stock_qty) : Infinity;
  }

  // Money is counted in centavos so adding prices never produces 0.30000000000000004.
  function toCentavos(amount) {
    return Math.round(Number(amount) * 100);
  }

  function calculateTotals() {
    let subtotal = 0;
    cart.forEach(function ({ product, qty }) {
      subtotal += toCentavos(product.selling_price) * qty;
    });

    const discount = toCentavos(discountInput.value || 0);
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxSettings.tax_enabled ? Math.round((taxable * Number(taxSettings.tax_rate || 0)) / 100) : 0;

    return { subtotal, discount, tax, total: taxable + tax };
  }

  function formatCentavos(centavos) {
    return formatPeso(centavos / 100);
  }

  function addToCart(product) {
    const existing = cart.get(Number(product.id));
    const currentQty = existing ? existing.qty : 0;

    // This check gives immediate feedback; the API must recheck stock at checkout.
    if (currentQty >= stockLimit(product)) {
      showMessage(saleMessage, 'Only ' + product.stock_qty + ' units available for ' + product.name + '.', true);
      return;
    }

    showStatus(saleMessage, '');
    cart.set(Number(product.id), { ...existing, product, qty: currentQty + 1 });
    renderSale();
  }

  function renderCatalog(products) {
    catalogRows.replaceChildren();

    if (products.length === 0) {
      catalogRows.append(createEmptyRow(5, 'No products in stock match your search.'));
      return;
    }

    products.forEach(function (product) {
      const row = document.createElement('tr');
      const actionCell = document.createElement('td');
      const addButton = createButton('Add');

      // Include the product name so repeated Add buttons are distinguishable to screen readers.
      addButton.setAttribute('aria-label', 'Add ' + product.name + ' to sale');
      addButton.addEventListener('click', () => addToCart(product));
      actionCell.append(addButton);

      row.append(
        createCell(product.sku),
        createCell(product.name),
        createCell(isTracked(product) ? product.stock_qty : 'Not tracked', 'numeric'),
        createCell(formatPeso(product.selling_price), 'numeric'),
        actionCell
      );
      catalogRows.append(row);
    });
  }

  async function loadProducts() {
    const request = ++catalogRequest;
    catalogReady = false;
    renderBalance();
    const query = new URLSearchParams();
    if (searchInput.value.trim() !== '') {
      query.set('q', searchInput.value.trim());
    }

    showStatus(productMessage, 'Loading products…');

    try {
      const data = await apiGet('sales.php?' + query);
      if (request !== catalogRequest) return;
      catalogReady = true;

      // Use the business's checkout settings when displaying estimated tax.
      taxSettings = data.checkout || taxSettings;
      if (Array.isArray(data.payment_methods)) {
        PAYMENT_METHODS = data.payment_methods;
        paymentLines.forEach(function (line) {
          if (!PAYMENT_METHODS.includes(line.method)) line.method = PAYMENT_METHODS[0];
        });
      }
      renderCatalog(data.products);
      refreshCartProducts(data.products);
      showStatus(productMessage, data.products.length + (data.products.length === 1 ? ' available product.' : ' available products.'));
      renderSale();
    } catch (error) {
      if (request !== catalogRequest) return;
      catalogReady = false;
      renderBalance();
      // Clear old catalog results so a failed request does not leave stale availability visible.
      catalogRows.replaceChildren();
      showMessage(productMessage, 'Could not load products. ' + error.message, true);
    }
  }

  // Cart lines keep the product as it was when it was added. After a reload, swap in the
  // latest price and stock, otherwise a price change makes every checkout attempt fail.
  // Products missing from a search result are left alone; they may just not match the search.
  function refreshCartProducts(products) {
    products.forEach(function (product) {
      const line = cart.get(Number(product.id));
      if (line) {
        line.product = product;
      }
    });
  }

  function createQuantityCell(productId, product, qty) {
    const cell = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    if (isTracked(product)) input.max = product.stock_qty;
    input.step = '1';
    input.value = qty;
    input.setAttribute('aria-label', 'Quantity for ' + product.name);

    input.addEventListener('change', function () {
      const newQty = Number(input.value);
      const isValid = Number.isInteger(newQty) && newQty >= 1 && newQty <= stockLimit(product);

      if (!isValid) {
        showMessage(saleMessage, isTracked(product) ? 'Enter a quantity from 1 to ' + product.stock_qty + '.' : 'Enter a whole-number quantity of at least 1.', true);
        input.value = qty;
        return;
      }

      showStatus(saleMessage, '');
      cart.get(productId).qty = newQty;
      renderSale();
    });

    cell.append(input);
    return cell;
  }

  function createCartItemCell(line) {
    const { product } = line;
    const cell = createCell(product.name);
    const serialized = product.is_serialized === true || product.is_serialized === 't';
    if (Number(product.warranty_days) <= 0 || !product.warranty_days || (!isTracked(product) && !serialized)) return cell;

    const details = document.createElement('details');
    details.className = 'cart-identifiers';
    details.open = Boolean(line.showIdentifiers);
    details.addEventListener('toggle', () => { line.showIdentifiers = details.open; });
    const summary = document.createElement('summary');
    summary.textContent = 'IMEI or serial (optional)';
    const label = document.createElement('label');
    label.textContent = 'One device identifier per line';
    const input = document.createElement('textarea');
    input.rows = 2;
    input.value = line.identifiers || '';
    input.addEventListener('input', () => { line.identifiers = input.value; });
    label.append(input);
    details.append(summary, label);
    cell.append(details);
    return cell;
  }

  function checkoutItems() {
    const seen = new Set();
    const items = [];
    for (const [productId, line] of cart) {
      const serials = (line.identifiers || '').split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
      if (serials.length > line.qty) throw new Error('Enter at most ' + line.qty + ' device identifiers for ' + line.product.name + '.');
      for (const serial of serials) {
        if (serial.length > 100) throw new Error('Device identifiers must be at most 100 characters.');
        const key = serial.toUpperCase();
        if (seen.has(key)) throw new Error('A device identifier can only be used once per sale.');
        seen.add(key);
      }
      const item = { product_id: productId, qty: line.qty };
      if (serials.length) item.serial_or_imeis = serials;
      items.push(item);
    }
    if (seen.size > 100) throw new Error('Use up to 100 device identifiers per sale.');
    return items;
  }

  function renderCart() {
    cartRows.replaceChildren();

    if (cart.size === 0) {
      cartRows.append(createEmptyRow(4, 'No items yet. Add a product from the list.'));
      return;
    }

    cart.forEach(function (line, productId) {
      const { product, qty } = line;
      const row = document.createElement('tr');
      const removeCell = document.createElement('td');
      const removeButton = createButton('Remove');
      removeButton.setAttribute('aria-label', 'Remove ' + product.name);
      removeButton.addEventListener('click', function () {
        cart.delete(productId);
        renderSale();
      });
      removeCell.append(removeButton);

      row.append(
        createCartItemCell(line),
        createQuantityCell(productId, product, qty),
        createCell(formatPeso(product.selling_price), 'numeric'),
        removeCell
      );
      cartRows.append(row);
    });
  }

  function createPaymentRow(line, index) {
    const row = document.createElement('div');
    row.className = 'payment-row';

    const methodSelect = document.createElement('select');
    methodSelect.setAttribute('aria-label', 'Payment method ' + (index + 1));
    PAYMENT_METHODS.forEach((method) => methodSelect.append(new Option(paymentLabel(method), method)));
    methodSelect.value = line.method;
    methodSelect.addEventListener('change', function () {
      line.method = methodSelect.value;
      renderBalance();
    });

    const amountInput = document.createElement('input');
    amountInput.type = 'number';
    amountInput.min = '0';
    amountInput.step = '0.01';
    amountInput.value = line.amount;
    amountInput.setAttribute('aria-label', 'Amount for payment ' + (index + 1));
    amountInput.addEventListener('input', function () {
      line.amount = amountInput.value;

      // Update only the balance while typing so the payment input keeps focus.
      renderBalance();
    });

    const referenceInput = document.createElement('input');
    referenceInput.className = 'payment-reference';
    referenceInput.maxLength = 120;
    referenceInput.placeholder = 'Reference number (optional)';
    referenceInput.value = line.reference;
    referenceInput.setAttribute('aria-label', 'Reference for payment ' + (index + 1));
    referenceInput.addEventListener('input', function () {
      line.reference = referenceInput.value.trim();
    });

    row.append(methodSelect, amountInput, referenceInput);

    // Keep at least one payment row available.
    if (paymentLines.length > 1) {
      const removeButton = createButton('Remove payment');
      removeButton.setAttribute('aria-label', 'Remove payment ' + (index + 1));
      removeButton.addEventListener('click', function () {
        paymentLines.splice(index, 1);
        renderSale();
      });
      row.append(removeButton);
    }

    return row;
  }

  function renderPayments() {
    paymentRows.replaceChildren(...paymentLines.map(createPaymentRow));
    addPaymentButton.disabled = PAYMENT_METHODS.length === 0 || paymentLines.length >= MAX_PAYMENTS;
  }

  function remainingCentavos() {
    const paid = paymentLines.reduce((sum, line) => sum + toCentavos(line.amount || 0), 0);
    return calculateTotals().total - paid;
  }

  function renderBalance() {
    const totals = calculateTotals();
    const remaining = remainingCentavos();
    const discountIsValid = discountInput.validity.valid && /^\d{1,9}(\.\d{1,2})?$/.test(discountInput.value || '0')
      && totals.discount >= 0 && totals.discount <= totals.subtotal;
    const paymentsAreValid = paymentLines.every(function (line) {
      return PAYMENT_METHODS.includes(line.method) && /^\d{1,9}(\.\d{1,2})?$/.test(line.amount) && toCentavos(line.amount) > 0;
    });

    if (PAYMENT_METHODS.length === 0) {
      showMessage(balanceMessage, 'No payment methods are enabled. Ask the owner to enable one.', true);
    } else if (!discountIsValid) {
      showMessage(balanceMessage, 'Enter a discount from zero to the subtotal with at most two decimal places.', true);
    } else if (totals.total <= 0) {
      showStatus(balanceMessage, '');
    } else if (remaining > 0) {
      showStatus(balanceMessage, 'Still to pay: ' + formatCentavos(remaining));
    } else if (remaining < 0) {
      showMessage(balanceMessage, 'Payments are ' + formatCentavos(-remaining) + ' over the total.', true);
    } else if (!paymentsAreValid) {
      showMessage(balanceMessage, 'Each payment must be greater than zero and have at most two decimal places.', true);
    } else {
      showMessage(balanceMessage, 'Payments match the total.');
    }

    // Enable checkout only when the cart, discount, and payment balance pass these checks.
    completeButton.disabled = isSubmitting || !catalogReady || cart.size === 0 || !discountIsValid
      || totals.total <= 0 || remaining !== 0 || !paymentsAreValid;
  }

  function renderSale() {
    const totals = calculateTotals();

    // With one payment the amount simply follows the total.
    if (paymentLines.length === 1) {
      paymentLines[0].amount = totals.total > 0 ? (totals.total / 100).toFixed(2) : '';
    }

    root.querySelector('#subtotal').textContent = formatCentavos(totals.subtotal);
    root.querySelector('#tax-total').textContent = formatCentavos(totals.tax);
    root.querySelector('#total').textContent = formatCentavos(totals.total);

    renderCart();
    renderPayments();
    renderBalance();
  }

  async function completeSale() {
    renderBalance();
    if (completeButton.disabled) return;

    const totals = calculateTotals();

    // Keep checkout disabled even if the form is rendered again during the request.
    let items;
    try {
      items = checkoutItems();
    } catch (error) {
      showMessage(saleMessage, error.message, true);
      return;
    }

    isSubmitting = true;
    renderBalance();
    showStatus(saleMessage, 'Recording sale…');

    try {
      // Send product IDs and quantities; the API calculates final prices and totals.
      const result = await apiPost('sales.php', {
        customer_id: root.querySelector('#customer-id').value || null,
        discount: (totals.discount / 100).toFixed(2),
        items,
        payments: paymentLines.map((line) => ({
          method: line.method,
          amount: Number(line.amount).toFixed(2),
          reference: line.reference,
        })),
      });

      if (root.isConnected) window.location.href = 'receipt.html?new=1&id=' + encodeURIComponent(result.id);
    } catch (error) {
      showMessage(saleMessage, error.message, true);

      // Stock may have changed since the list loaded, so refresh it.
      await loadProducts();
      isSubmitting = false;
      renderBalance();
    }
  }

  addPaymentButton.addEventListener('click', function () {
    // Start the additional payment with the unpaid balance, never a negative amount.
    const remaining = Math.max(0, remainingCentavos());
    const nextMethod = PAYMENT_METHODS.find((method) => method !== 'cash') || PAYMENT_METHODS[0];
    paymentLines.push({ method: nextMethod, amount: (remaining / 100).toFixed(2), reference: '' });
    renderSale();
  });

  // Wait for a typing pause to avoid requesting the catalog on every keystroke.
  searchInput.addEventListener('input', debounce(loadProducts));
  discountInput.addEventListener('input', renderSale);
  completeButton.addEventListener('click', completeSale);

  renderSale();
  await loadProducts();
}
