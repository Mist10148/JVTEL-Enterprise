import { apiPost } from '../api.js';
import { formatPeso, paymentLabel } from './format.js';
import { showMessage, showStatus, createCell, createButton, createEmptyRow, debounce } from './ui-helpers.js';
import { mountCustomerPickers } from './customer-picker.js';
import { icon } from './icons.js';

export async function mountPage(root, { apiGet }) {
  mountCustomerPickers(root, apiGet);

  // JVTEL accepts cash and GCash until Settings provides the enabled methods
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

  // Key cart entries by product ID so adding the same product increases its quantity
  const cart = new Map();
  const paymentLines = [{ method: 'cash', amount: '', reference: '' }];
  let isSubmitting = false;
  let catalogReady = false;
  let catalogRequest = 0;
  let taxSettings = { tax_enabled: false, tax_rate: 0 };

  // Only gadgets have their stock counted; other products have no quantity limit
  function isTracked(product) {
    return product.track_stock === undefined || product.track_stock === true || product.track_stock === 't';
  }

  function stockLimit(product) {
    return isTracked(product) ? Number(product.stock_qty) : Infinity;
  }

  // Money is counted in centavos so adding prices never produces 0.30000000000000004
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

    // This check gives immediate feedback; the API must recheck stock at checkout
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
      catalogRows.append(createEmptyRow(4, 'No products in stock match your search.'));
      return;
    }

    products.forEach(function (product) {
      const row = document.createElement('tr');
      const actionCell = document.createElement('td');
      actionCell.className = 'num';
      const addButton = createButton('Add', 'btn btn-outline btn-sm');
      addButton.prepend(icon('plus'));

      // Include the product name so repeated Add buttons are distinguishable to screen readers
      addButton.setAttribute('aria-label', 'Add ' + product.name + ' to sale');
      addButton.addEventListener('click', () => addToCart(product));
      actionCell.append(addButton);

      // Name on top; SKU (and "Not tracked" for items without a stock count) underneath
      const productCell = document.createElement('td');
      const name = document.createElement('span');
      name.className = 'cell-main';
      name.textContent = product.name;
      const sub = document.createElement('span');
      sub.className = 'cell-sub';
      sub.textContent = [product.sku, isTracked(product) ? '' : 'Not tracked'].filter(Boolean).join(' · ');
      productCell.append(name);
      if (sub.textContent) productCell.append(sub);

      row.append(
        productCell,
        isTracked(product) ? createCell(product.stock_qty, 'num') : createCell('—', 'num muted'),
        createCell(formatPeso(product.selling_price), 'num'),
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

      // Use the business's checkout settings when displaying estimated tax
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
      // Clear old catalog results so a failed request does not leave stale availability visible
      catalogRows.replaceChildren();
      showMessage(productMessage, 'Could not load products. ' + error.message, true);
    }
  }

  // After a reload, swap in the latest price and stock for products already in the cart
  function refreshCartProducts(products) {
    products.forEach(function (product) {
      const line = cart.get(Number(product.id));
      if (line) {
        line.product = product;
      }
    });
  }

  // Quantity stepper where typed and stepped values go through the same check
  function createQuantityControl(productId, product, qty) {
    const wrap = document.createElement('div');
    wrap.className = 'qty';

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    if (isTracked(product)) input.max = product.stock_qty;
    input.step = '1';
    input.value = qty;
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', 'Quantity for ' + product.name);

    function applyQuantity(newQty) {
      const isValid = Number.isInteger(newQty) && newQty >= 1 && newQty <= stockLimit(product);

      if (!isValid) {
        showMessage(saleMessage, isTracked(product) ? 'Enter a quantity from 1 to ' + product.stock_qty + '.' : 'Enter a whole-number quantity of at least 1.', true);
        input.value = qty;
        return;
      }

      showStatus(saleMessage, '');
      cart.get(productId).qty = newQty;
      renderSale();
      // The cart is rebuilt, so put focus back on the same control for keyboard users
      root.querySelector('[data-qty-focus="' + productId + '-' + focusTarget + '"]')?.focus();
    }

    let focusTarget = 'input';
    input.dataset.qtyFocus = productId + '-input';
    input.addEventListener('change', function () {
      focusTarget = 'input';
      applyQuantity(Number(input.value));
    });

    function stepButton(label, delta, text) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-label', label + ' ' + product.name);
      button.dataset.qtyFocus = productId + '-' + (delta > 0 ? 'up' : 'down');
      button.addEventListener('click', function () {
        focusTarget = delta > 0 ? 'up' : 'down';
        applyQuantity(qty + delta);
      });
      return button;
    }

    wrap.append(stepButton('Decrease', -1, '−'), input, stepButton('Increase', 1, '+'));
    return wrap;
  }

  // IMEI / serial entry for products that carry a JVTEL warranty
  function createIdentifierField(line, productId) {
    const { product } = line;
    const serialized = product.is_serialized === true || product.is_serialized === 't';
    if (Number(product.warranty_days) <= 0 || !product.warranty_days || (!isTracked(product) && !serialized)) return null;

    const details = document.createElement('details');
    details.className = 'cart-identifiers imei';
    details.open = Boolean(line.showIdentifiers);
    details.addEventListener('toggle', () => { line.showIdentifiers = details.open; });
    const summary = document.createElement('summary');
    summary.textContent = 'IMEI or serial (optional)';
    const label = document.createElement('label');
    label.className = 'sr-only';
    label.htmlFor = 'imei-' + productId;
    label.textContent = 'IMEI or serial for ' + product.name + ', one per line';
    const input = document.createElement('textarea');
    input.id = 'imei-' + productId;
    input.className = 'textarea';
    input.rows = 2;
    input.placeholder = 'One device identifier per line';
    input.value = line.identifiers || '';
    input.addEventListener('input', () => { line.identifiers = input.value; });
    details.append(summary, label, input);
    return details;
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

    let itemCount = 0;
    cart.forEach(({ qty }) => { itemCount += qty; });
    root.querySelector('#cart-count').textContent = itemCount + (itemCount === 1 ? ' item' : ' items');
    root.querySelector('#clear-cart').hidden = cart.size === 0;

    if (cart.size === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty cart-empty';
      empty.setAttribute('role', 'listitem');
      const title = document.createElement('strong');
      title.textContent = 'No items yet';
      empty.append(icon('cart'), title, 'Search or scan a product to add it.');
      cartRows.append(empty);
      return;
    }

    cart.forEach(function (line, productId) {
      const { product, qty } = line;
      const row = document.createElement('div');
      row.className = 'cart-line';
      row.setAttribute('role', 'listitem');

      const info = document.createElement('div');
      const name = document.createElement('span');
      name.className = 'cell-main';
      name.textContent = product.name;
      const each = document.createElement('span');
      each.className = 'cell-sub';
      each.textContent = formatPeso(product.selling_price) + ' each';
      info.append(name, each);

      const priceWrap = document.createElement('div');
      priceWrap.className = 'line-total';
      const lineTotal = document.createElement('span');
      lineTotal.className = 'line-price';
      lineTotal.textContent = formatCentavos(toCentavos(product.selling_price) * qty);
      const removeButton = createButton('', 'btn btn-sm btn-icon btn-danger-ghost');
      removeButton.append(icon('trash'));
      removeButton.setAttribute('aria-label', 'Remove ' + product.name);
      removeButton.title = 'Remove';
      removeButton.addEventListener('click', function () {
        cart.delete(productId);
        renderSale();
        searchInput.focus();
      });
      priceWrap.append(lineTotal, removeButton);

      row.append(info, createQuantityControl(productId, product, qty), priceWrap);
      const identifiers = createIdentifierField(line, productId);
      if (identifiers) row.append(identifiers);
      cartRows.append(row);
    });
  }

  function createPaymentRow(line, index) {
    const row = document.createElement('div');
    row.className = 'payment-row';

    const methodSelect = document.createElement('select');
    methodSelect.className = 'select';
    methodSelect.setAttribute('aria-label', 'Payment method ' + (index + 1));
    PAYMENT_METHODS.forEach((method) => methodSelect.append(new Option(paymentLabel(method), method)));
    methodSelect.value = line.method;
    methodSelect.addEventListener('change', function () {
      line.method = methodSelect.value;
      renderBalance();
    });

    const amountInput = document.createElement('input');
    amountInput.className = 'input';
    amountInput.inputMode = 'decimal';
    amountInput.type = 'number';
    amountInput.min = '0';
    amountInput.step = '0.01';
    amountInput.value = line.amount;
    amountInput.setAttribute('aria-label', 'Amount for payment ' + (index + 1));
    amountInput.addEventListener('input', function () {
      line.amount = amountInput.value;

      // Update only the balance while typing so the payment input keeps focus
      renderBalance();
    });

    const referenceInput = document.createElement('input');
    referenceInput.className = 'input payment-reference';
    referenceInput.maxLength = 120;
    referenceInput.placeholder = 'Reference number (optional)';
    referenceInput.value = line.reference;
    referenceInput.setAttribute('aria-label', 'Reference for payment ' + (index + 1));
    referenceInput.addEventListener('input', function () {
      line.reference = referenceInput.value.trim();
    });

    // ₱ prefix on the amount, as in the design
    const amountWrap = document.createElement('div');
    amountWrap.className = 'input-wrap';
    const peso = document.createElement('span');
    peso.className = 'affix';
    peso.setAttribute('aria-hidden', 'true');
    peso.textContent = '₱';
    amountWrap.append(peso, amountInput);

    row.append(methodSelect, amountWrap);

    // Keep at least one payment row available
    if (paymentLines.length > 1) {
      const removeButton = createButton('', 'btn btn-icon btn-danger-ghost');
      removeButton.append(icon('trash'));
      removeButton.title = 'Remove payment';
      removeButton.setAttribute('aria-label', 'Remove payment ' + (index + 1));
      removeButton.addEventListener('click', function () {
        paymentLines.splice(index, 1);
        renderSale();
        addPaymentButton.focus();
      });
      row.append(removeButton);
    } else {
      row.append(document.createElement('span'));
    }

    row.append(referenceInput);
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

    // Enable checkout only when the cart, discount, and payment balance pass these checks
    completeButton.disabled = isSubmitting || !catalogReady || cart.size === 0 || !discountIsValid
      || totals.total <= 0 || remaining !== 0 || !paymentsAreValid;
  }

  function renderSale() {
    const totals = calculateTotals();

    // With one payment the amount simply follows the total
    if (paymentLines.length === 1) {
      paymentLines[0].amount = totals.total > 0 ? (totals.total / 100).toFixed(2) : '';
    }

    root.querySelector('#subtotal').textContent = formatCentavos(totals.subtotal);
    root.querySelector('#tax-total').textContent = formatCentavos(totals.tax);
    root.querySelector('#total').textContent = formatCentavos(totals.total);
    root.querySelector('#discount-total').textContent = '−' + formatCentavos(totals.discount > 0 ? totals.discount : 0);
    root.querySelector('#complete-total').textContent = formatCentavos(totals.total);

    renderCart();
    renderPayments();
    renderBalance();
  }

  async function completeSale() {
    renderBalance();
    if (completeButton.disabled) return;

    const totals = calculateTotals();

    // Keep checkout disabled even if the form is rendered again during the request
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
      // Send product IDs and quantities; the API calculates final prices and totals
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

      // Stock may have changed since the list loaded, so refresh it
      await loadProducts();
      isSubmitting = false;
      renderBalance();
    }
  }

  addPaymentButton.addEventListener('click', function () {
    // Start the additional payment with the unpaid balance, never a negative amount
    const remaining = Math.max(0, remainingCentavos());
    const nextMethod = PAYMENT_METHODS.find((method) => method !== 'cash') || PAYMENT_METHODS[0];
    paymentLines.push({ method: nextMethod, amount: (remaining / 100).toFixed(2), reference: '' });
    renderSale();
  });

  root.querySelector('#clear-cart').addEventListener('click', function () {
    cart.clear();
    showStatus(saleMessage, '');
    renderSale();
    searchInput.focus();
  });

  // Wait for a typing pause to avoid requesting the catalog on every keystroke
  searchInput.addEventListener('input', debounce(loadProducts));
  discountInput.addEventListener('input', renderSale);
  completeButton.addEventListener('click', completeSale);

  renderSale();
  await loadProducts();
}
