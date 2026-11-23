import { apiPost, apiPut, can } from '../api.js';
import { formatPeso, formatDateTime } from './format.js';
import { showMessage, showStatus, createCell, createButton, createEmptyRow, debounce } from './ui-helpers.js';

export async function mountPage(root, { apiGet, user }) {
  // These mirror the API rules. The API still rejects anyone who is not allowed.
  // inventory.php checks "create" for new products and stock adjustments (POST)
  // and "edit" for product changes (PUT), so the screen checks the same permissions.
  const CAN_CREATE = can('inventory', 'create');
  const CAN_EDIT = can('inventory', 'edit');
  const CAN_USE_FORM = CAN_CREATE || CAN_EDIT;
  const CAN_SEE_COST = ['owner', 'manager', 'bookkeeper'].includes(user.role);

  const VARIANT_FIELDS = { storage: 'variant_storage', color: 'variant_color', condition: 'variant_condition' };

  // JVTEL counts stock only for gadgets. Other products are sold without a stock count.
  const GADGET_CATEGORIES = ['Smartphones', 'Tablets'];

  // JVTEL's own warranty period: brand-new gadgets 7 days (replacement), pre-owned 60,
  // other products 7. Staff set 0 for cases and tempered glass.
  function suggestedWarrantyDays(isGadget, condition) {
    if (isGadget && condition === 'Pre-owned') return 60;
    return 7;
  }

  function isTrue(value) {
    return value === true || value === 't';
  }

  const form = root.querySelector('#product-form');
  const formCard = root.querySelector('#product-form-card');
  const formMessage = root.querySelector('#form-message');
  const rows = root.querySelector('#product-rows');
  const listMessage = root.querySelector('#list-message');
  const searchInput = root.querySelector('#search');
  const lowStockOnly = root.querySelector('#low-stock-only');
  const stockTools = root.querySelector('#stock-tools');
  const adjustForm = root.querySelector('#adjust-form');
  const adjustMessage = root.querySelector('#adjust-message');
  const stockHint = root.querySelector('#quantity-hint');

  // Empty-state rows must span only the columns visible to this user.
  const COLUMN_COUNT = 8 + (CAN_SEE_COST ? 1 : 0);

  let products = [];
  let productRequest = 0;
  let stockProductId = null;
  let stockProductName = '';
  let savingProduct = false;
  let adjustingStock = false;

  // Accept variants returned as either JSON text or an already parsed object.
  function parseVariant(variant) {
    if (typeof variant === 'string') {
      return JSON.parse(variant || '{}');
    }
    return variant || {};
  }

  function readVariantFromForm() {
    const variant = {};
    Object.entries(VARIANT_FIELDS).forEach(function ([label, fieldName]) {
      variant[label] = form.elements.namedItem(fieldName).value.trim();
    });
    return variant;
  }

  function resetForm() {
    form.reset();

    // Clear the ID so the next submission creates a product instead of updating one.
    form.elements.id.value = '';
    root.querySelector('#product-form-title').textContent = 'Add product';
    root.querySelector('#cancel-edit').hidden = true;

    // Quantity is only typed in as opening stock for a new product.
    form.elements.stock_qty.disabled = false;
    stockHint.hidden = true;
    applySuggestedDefaults();
  }

  function selectedCategoryIsGadget() {
    const select = form.elements.category_id;
    const option = select.options[select.selectedIndex];
    return Boolean(option && GADGET_CATEGORIES.includes(option.textContent));
  }

  // For a new product, follow the category and condition with sensible defaults.
  // Editing an existing product never changes saved values on its own.
  function applySuggestedDefaults() {
    if (form.elements.id.value) return;
    const isGadget = selectedCategoryIsGadget();
    form.elements.track_stock.checked = isGadget || form.elements.category_id.value === '';
    form.elements.warranty_days.value = suggestedWarrantyDays(isGadget, form.elements.variant_condition.value);
    syncStockField();
  }

  // Untracked products have no opening stock to enter.
  function syncStockField() {
    if (form.elements.id.value) return;
    form.elements.stock_qty.disabled = !form.elements.track_stock.checked;
  }

  // Older products may use condition labels that are no longer offered; keep them selectable.
  function ensureConditionOption(value) {
    const select = form.elements.variant_condition;
    if (value && ![...select.options].some((option) => option.value === value)) {
      select.append(new Option(value, value));
    }
  }

  function fillFormForEdit(product) {
    const variant = parseVariant(product.variant);

    form.elements.id.value = product.id;
    form.elements.sku.value = product.sku || '';
    form.elements.barcode.value = product.barcode || '';
    form.elements.namedItem('name').value = product.name;
    form.elements.brand.value = product.brand || '';
    form.elements.category_id.value = product.category_id || '';
    form.elements.cost_price.value = product.cost_price ?? 0;
    form.elements.selling_price.value = product.selling_price;
    form.elements.stock_qty.value = product.stock_qty;

    // Disabled fields are left out of the request, so saving cannot overwrite stock.
    form.elements.stock_qty.disabled = true;
    stockHint.hidden = false;
    form.elements.reorder_point.value = product.reorder_point;
    form.elements.image_url.value = product.image_url || '';
    form.elements.warranty_days.value = product.warranty_days ?? 0;

    // Handle both JavaScript booleans and PostgreSQL's text representation.
    form.elements.is_published.checked = isTrue(product.is_published);
    form.elements.track_stock.checked = isTrue(product.track_stock);

    ensureConditionOption(variant.condition);
    Object.entries(VARIANT_FIELDS).forEach(function ([label, fieldName]) {
      form.elements.namedItem(fieldName).value = variant[label] || '';
    });

    root.querySelector('#product-form-title').textContent = 'Edit ' + product.name;
    root.querySelector('#cancel-edit').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function createStatusCell(product) {
    const cell = document.createElement('td');
    const badge = document.createElement('span');
    const stock = Number(product.stock_qty);

    // Out-of-stock status takes priority because zero stock can also count as low stock.
    if (!isTrue(product.track_stock)) {
      badge.className = 'badge';
      badge.textContent = 'Not tracked';
    } else if (stock <= 0) {
      badge.className = 'badge badge-danger';
      badge.textContent = 'Out of stock';
    } else if (product.is_low_stock === true || product.is_low_stock === 't') {
      badge.className = 'badge badge-warning';
      badge.textContent = 'Low stock';
    } else {
      badge.className = 'badge badge-success';
      badge.textContent = 'In stock';
    }

    cell.append(badge);
    return cell;
  }

  function createActionCell(product) {
    const cell = document.createElement('td');
    const historyButton = createButton('History');
    historyButton.addEventListener('click', () => openStockTools(product, false));
    cell.append(historyButton);

    if (CAN_EDIT) {
      const editButton = createButton('Edit');
      editButton.addEventListener('click', () => fillFormForEdit(product));
      cell.append(editButton);
    }

    // Stock can only be adjusted for products whose stock is counted.
    if (CAN_CREATE && isTrue(product.track_stock)) {
      const adjustButton = createButton('Adjust stock');
      adjustButton.addEventListener('click', () => openStockTools(product, true));
      cell.append(adjustButton);
    }

    return cell;
  }

  function renderProducts() {
    rows.replaceChildren();

    if (products.length === 0) {
      rows.append(createEmptyRow(COLUMN_COUNT, 'No products match your search.'));
      return;
    }

    products.forEach(function (product) {
      const row = document.createElement('tr');
      row.append(createCell(product.sku), createCell(product.name), createCell(product.category_name));

      if (CAN_SEE_COST) {
        row.append(createCell(formatPeso(product.cost_price), 'numeric'));
      }

      row.append(
        createCell(formatPeso(product.selling_price), 'numeric'),
        createCell(isTrue(product.track_stock) ? product.stock_qty : '—', 'numeric'),
        createCell(isTrue(product.track_stock) ? product.reorder_point : '—', 'numeric'),
        createStatusCell(product),
        createActionCell(product)
      );
      rows.append(row);
    });
  }

  async function loadProducts() {
    const request = ++productRequest;
    const query = new URLSearchParams();
    if (searchInput.value.trim() !== '') {
      query.set('q', searchInput.value.trim());
    }
    if (lowStockOnly.checked) {
      query.set('view', 'low_stock');
    }

    showStatus(listMessage, 'Loading products…');

    try {
      const results = await apiGet('inventory.php?' + query);
      if (request !== productRequest) return;
      showProducts(results);
    } catch (error) {
      if (request !== productRequest) return;
      // Clear old results so a failed request does not leave misleading data visible.
      rows.replaceChildren();
      showMessage(listMessage, 'Could not load products. ' + error.message, true);
    }
  }

  function showProducts(results) {
    products = results;
    renderProducts();
    showStatus(listMessage, products.length + (products.length === 1 ? ' product.' : ' products.'));
  }

  async function loadWorkspace() {
    try {
      // One request avoids a second database connection for the category dropdown.
      const { categories, products: results } = await apiGet('inventory.php?view=workspace');
      const categorySelect = root.querySelector('#category');
      categories.forEach((category) => categorySelect.append(new Option(category.name, category.id)));
      applySuggestedDefaults();
      showProducts(results);
    } catch (error) {
      showMessage(listMessage, 'Could not load inventory. ' + error.message, true);
      showMessage(formMessage, 'Could not load categories. Reload the page to try again.', true);
    }
  }

  async function loadMovements(productId) {
    const body = root.querySelector('#movement-rows');
    body.replaceChildren(createEmptyRow(5, 'Loading stock movements…'));

    try {
      const movements = await apiGet('inventory.php?view=movements&id=' + encodeURIComponent(productId));

      if (productId !== stockProductId) return;
      body.replaceChildren();

      if (movements.length === 0) {
        body.append(createEmptyRow(5, 'No stock movements yet.'));
        return;
      }

      movements.forEach(function (movement) {
        const row = document.createElement('tr');
        const change = Number(movement.qty_change);
        row.append(
          createCell(formatDateTime(movement.created_at)),
          createCell((change > 0 ? '+' : '') + change, 'numeric'),
          createCell(movement.reason),
          createCell(movement.note),
          createCell(movement.user_name)
        );
        body.append(row);
      });
    } catch (error) {
      if (productId !== stockProductId) return;
      body.replaceChildren();
      showMessage(adjustMessage, 'Could not load movement history. ' + error.message, true);
    }
  }

  // Untracked products have no stock count, so don't claim "0 on hand" for them.
  function setStockTitle(name, stockQty) {
    const stockText = stockQty === null ? 'Stock not tracked' : stockQty + ' on hand';
    root.querySelector('#stock-tools-title').textContent = name + ' · ' + stockText;
  }

  function openStockTools(product, allowAdjust) {
    if (adjustingStock) return;
    // Remember which product subsequent stock adjustments should affect.
    stockProductId = product.id;
    stockProductName = product.name;
    setStockTitle(product.name, isTrue(product.track_stock) ? product.stock_qty : null);
    adjustForm.hidden = !allowAdjust;
    adjustForm.reset();
    showStatus(adjustMessage, '');
    stockTools.hidden = false;
    loadMovements(product.id);
    stockTools.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();

    const data = Object.fromEntries(new FormData(form));
    const id = data.id;
    if (savingProduct || (id ? !CAN_EDIT : !CAN_CREATE)) return;
    delete data.id;

    // Replace the separate variant inputs with the nested object expected by the API.
    Object.values(VARIANT_FIELDS).forEach(function (fieldName) {
      delete data[fieldName];
    });
    data.variant = readVariantFromForm();

    // FormData omits unchecked checkboxes, so send both checkbox states explicitly.
    data.is_published = form.elements.is_published.checked;
    data.track_stock = form.elements.track_stock.checked;

    const saveButton = form.querySelector('button[type=submit]');
    savingProduct = true;
    saveButton.disabled = true;

    try {
      if (id) {
        await apiPut('inventory.php', { id, ...data });
      } else {
        await apiPost('inventory.php', data);
      }

      resetForm();
      showMessage(formMessage, id ? 'Product updated.' : 'Product added.');
      await loadProducts();
    } catch (error) {
      showMessage(formMessage, error.message, true);
    } finally {
      savingProduct = false;
      saveButton.disabled = false;
    }
  });

  adjustForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (adjustingStock || !CAN_CREATE || !stockProductId) return;
    const change = Number(root.querySelector('#adjust-change').value);
    const note = root.querySelector('#adjust-note').value.trim();

    if (!Number.isSafeInteger(change) || change === 0 || !note) {
      showMessage(adjustMessage, 'Enter a non-zero whole-number change and a reason.', true);
      return;
    }

    const saveButton = adjustForm.querySelector('button[type=submit]');
    const adjustedProductId = stockProductId;
    adjustingStock = true;
    saveButton.disabled = true;

    try {
      const result = await apiPost('inventory.php', {
        action: 'adjust_stock',
        id: adjustedProductId,
        quantity_change: change,
        note,
      });

      await loadProducts();
      if (adjustedProductId === stockProductId) {
        adjustForm.reset();
        showMessage(adjustMessage, 'Stock updated. Now ' + result.stock_qty + ' on hand.');
        setStockTitle(stockProductName, result.stock_qty);
        await loadMovements(adjustedProductId);
      }
    } catch (error) {
      if (adjustedProductId === stockProductId) showMessage(adjustMessage, error.message, true);
    } finally {
      adjustingStock = false;
      saveButton.disabled = false;
    }
  });

  root.querySelector('#cancel-edit').addEventListener('click', resetForm);
  form.elements.category_id.addEventListener('change', applySuggestedDefaults);
  form.elements.variant_condition.addEventListener('change', applySuggestedDefaults);
  form.elements.track_stock.addEventListener('change', syncStockField);
  root.querySelector('#refresh').addEventListener('click', loadProducts);
  root.querySelector('#close-stock-tools').addEventListener('click', function () {
    stockTools.hidden = true;
  });
  lowStockOnly.addEventListener('change', loadProducts);

  // Wait for a typing pause to avoid sending a request for every keystroke.
  const searchProducts = debounce(loadProducts);
  searchInput.addEventListener('input', () => {
    productRequest++;
    searchProducts();
  });

  // Staff who cannot add or edit products only see the list.
  formCard.hidden = !CAN_USE_FORM;
  root.querySelector('#cost-field').hidden = !CAN_SEE_COST;
  root.querySelector('.cost-column').hidden = !CAN_SEE_COST;

  if (CAN_USE_FORM) await loadWorkspace();
  else await loadProducts();
}
