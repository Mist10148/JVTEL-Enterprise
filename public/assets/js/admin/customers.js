import { apiPost, apiPut, can } from '../api.js';
import { makeSkeleton } from '../loading.js';
import { formatPeso, formatDate, formatDateTime, statusLabel } from './format.js';
import { showMessage, showStatus, createCell, createEmptyRow, debounce } from './ui-helpers.js';

export async function mountPage(root, { apiGet, url }) {
  const search = root.querySelector('#customer-search');
  const rows = root.querySelector('#customer-rows');
  const listMessage = root.querySelector('#list-message');
  const panel = root.querySelector('#customer-panel');
  const form = root.querySelector('#customer-form');
  const formMessage = root.querySelector('#form-message');
  const save = root.querySelector('#save-customer');
  const panelTitle = root.querySelector('#panel-title');
  const history = root.querySelector('#customer-history');
  const newButton = root.querySelector('#new-customer');

  const canCreate = can('customers', 'create');
  const canEdit = can('customers', 'edit');
  newButton.hidden = !canCreate;
  let detailRequest = 0;
  let listRequest = 0;
  let canSave = false;
  let saving = false;

  function parseTags(tags) {
    if (Array.isArray(tags)) return tags;
    try {
      const parsed = JSON.parse(tags || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function listItems(target, items, describe, emptyText) {
    target.replaceChildren(
      ...(items.length
        ? items.map((item) => {
            const li = document.createElement('li');
            const content = describe(item);
            if (content instanceof Node) li.append(content);
            else li.textContent = content;
            return li;
          })
        : [Object.assign(document.createElement('li'), { className: 'admin-muted', textContent: emptyText })]),
    );
  }

  function setFormEnabled(enabled) {
    canSave = enabled;
    form.querySelectorAll('input, textarea').forEach((field) => {
      field.disabled = !enabled;
    });
    save.disabled = !enabled || saving;
  }

  function openPanel(title) {
    panel.hidden = false;
    panelTitle.textContent = title;
    showStatus(formMessage, '');
    panel.scrollIntoView({ block: 'start' });
  }

  async function openCustomer(id) {
    const request = ++detailRequest;
    panel.querySelectorAll('.skeleton-layout').forEach((skeleton) => skeleton.remove());
    const skeleton = makeSkeleton(1, 'table');
    openPanel('Customer details');
    panel.setAttribute('aria-busy', 'true');
    form.hidden = true;
    form.before(skeleton);
    showStatus(formMessage, 'Loading customer details');
    formMessage.classList.add('sr-only');
    setFormEnabled(false);
    history.hidden = true;
    try {
      const customer = await apiGet('customers.php?id=' + encodeURIComponent(id));
      if (request !== detailRequest) return false;
      form.elements.id.value = customer.id;
      form.elements.name.value = customer.name || '';
      form.elements.phone.value = customer.phone || '';
      form.elements.email.value = customer.email || '';
      form.elements.notes.value = customer.notes || '';
      form.elements.tags.value = parseTags(customer.tags).join(', ');
      setFormEnabled(canEdit);
      panelTitle.textContent = customer.name;
      form.hidden = false;

      listItems(root.querySelector('#history-sales'), customer.sales, (sale) => {
        const text = sale.receipt_no + ' · ' + formatPeso(sale.total) + ' · ' + formatDateTime(sale.created_at);
        // Technicians can view customers but not receipts, so only link when the receipt will open.
        if (!can('sales', 'view')) return text;
        const link = document.createElement('a');
        link.href = 'receipt.html?id=' + encodeURIComponent(sale.id);
        link.textContent = text;
        return link;
      }, 'No purchases yet.');
      listItems(root.querySelector('#history-warranties'), customer.warranties,
        (w) => (w.coverage || statusLabel(w.source_type)) + ' · until ' + formatDate(w.ends_on), 'No warranties.');
      history.hidden = false;
      showStatus(formMessage, '');
      return true;
    } catch (error) {
      if (request === detailRequest) showMessage(formMessage, 'Could not load the customer. ' + error.message, true);
      return false;
    } finally {
      skeleton.remove();
      if (request === detailRequest) {
        panel.removeAttribute('aria-busy');
        formMessage.classList.remove('sr-only');
      }
    }
  }

  function newCustomer() {
    detailRequest++;
    panel.querySelectorAll('.skeleton-layout').forEach((skeleton) => skeleton.remove());
    panel.removeAttribute('aria-busy');
    formMessage.classList.remove('sr-only');
    form.hidden = false;
    form.reset();
    form.elements.id.value = '';
    setFormEnabled(true);
    history.hidden = true;
    openPanel('Add customer');
    form.elements.name.focus();
  }

  async function loadCustomers() {
    const request = ++listRequest;
    const term = search.value.trim();
    showStatus(listMessage, 'Loading customers…');
    try {
      const customers = await apiGet('customers.php' + (term ? '?q=' + encodeURIComponent(term) : ''));
      if (request !== listRequest) return;
      rows.replaceChildren();
      if (customers.length === 0) {
        rows.append(createEmptyRow(3, term ? 'No customers match your search.' : 'No customers saved yet.'));
      }
      customers.forEach((customer) => {
        const row = document.createElement('tr');
        const nameCell = document.createElement('td');
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'link-button';
        open.textContent = customer.name;
        open.addEventListener('click', () => openCustomer(customer.id));
        nameCell.append(open);
        row.append(nameCell, createCell(customer.phone), createCell(customer.sale_count, 'numeric'));
        rows.append(row);
      });
      showStatus(listMessage, customers.length + (customers.length === 1 ? ' customer.' : ' customers.'));
    } catch (error) {
      if (request !== listRequest) return;
      rows.replaceChildren();
      showMessage(listMessage, 'Could not load customers. ' + error.message, true);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving || !canSave || panel.hidden) return;
    const request = detailRequest;
    const values = Object.fromEntries(new FormData(form));
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      email: values.email.trim() || null,
      notes: values.notes.trim() || null,
      tags: values.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    saving = true;
    save.disabled = true;
    try {
      if (values.id) {
        await apiPut('customers.php', { id: Number(values.id), ...payload });
        if (request === detailRequest) showMessage(formMessage, 'Customer saved.');
        await loadCustomers();
      } else {
        const created = await apiPost('customers.php', payload);
        await loadCustomers();
        if (request === detailRequest && await openCustomer(created.id)) showMessage(formMessage, 'Customer added.');
      }
    } catch (error) {
      if (request === detailRequest) showMessage(formMessage, error.message, true);
    } finally {
      saving = false;
      save.disabled = !canSave;
    }
  });

  newButton.addEventListener('click', newCustomer);
  root.querySelector('#close-panel').addEventListener('click', () => {
    detailRequest++;
    panel.hidden = true;
  });
  const searchCustomers = debounce(loadCustomers);
  search.addEventListener('input', () => {
    listRequest++;
    searchCustomers();
  });

  const requested = url.searchParams.get('id');
  const loadDetails = requested && /^\d+$/.test(requested);
  await Promise.all([loadCustomers(), loadDetails ? openCustomer(requested) : null]);
}
