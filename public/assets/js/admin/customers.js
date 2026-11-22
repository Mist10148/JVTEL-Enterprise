import { apiPost, apiPut, can } from '../api.js';
import { formatPeso, formatDate, formatDateTime, statusLabel } from './format.js';
import { showMessage, showStatus, createCell, createEmptyRow, debounce } from './ui-helpers.js';

export async function mountPage(root, { apiGet, user, url }) {
  const search = root.querySelector('#customer-search');
  const rows = root.querySelector('#customer-rows');
  const listMessage = root.querySelector('#list-message');
  const panel = root.querySelector('#customer-panel');
  const form = root.querySelector('#customer-form');
  const formMessage = root.querySelector('#form-message');
  const history = root.querySelector('#customer-history');
  const newButton = root.querySelector('#new-customer');

  const canCreate = can('customers', 'create');
  const canEdit = can('customers', 'edit');
  newButton.hidden = !canCreate;

  function parseTags(tags) {
    if (Array.isArray(tags)) return tags;
    try {
      return JSON.parse(tags || '[]');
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
    form.querySelectorAll('input, textarea, #save-customer').forEach((field) => {
      field.disabled = !enabled;
    });
  }

  function openPanel(title) {
    panel.hidden = false;
    root.querySelector('#panel-title').textContent = title;
    showStatus(formMessage, '');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function openCustomer(id) {
    openPanel('Loading…');
    history.hidden = true;
    try {
      const customer = await apiGet('customers.php?id=' + encodeURIComponent(id));
      form.elements.id.value = customer.id;
      form.elements.name.value = customer.name || '';
      form.elements.phone.value = customer.phone || '';
      form.elements.email.value = customer.email || '';
      form.elements.notes.value = customer.notes || '';
      form.elements.tags.value = parseTags(customer.tags).join(', ');
      setFormEnabled(canEdit);
      root.querySelector('#panel-title').textContent = customer.name;

      listItems(root.querySelector('#history-sales'), customer.sales, (sale) => {
        const link = document.createElement('a');
        link.href = 'receipt.html?id=' + encodeURIComponent(sale.id);
        link.textContent = sale.receipt_no + ' · ' + formatPeso(sale.total) + ' · ' + formatDateTime(sale.created_at);
        return link;
      }, 'No purchases yet.');
      listItems(root.querySelector('#history-warranties'), customer.warranties,
        (w) => (w.coverage || statusLabel(w.source_type)) + ' · until ' + formatDate(w.ends_on), 'No warranties.');
      history.hidden = false;
    } catch (error) {
      showMessage(formMessage, 'Could not load the customer. ' + error.message, true);
    }
  }

  function newCustomer() {
    form.reset();
    form.elements.id.value = '';
    setFormEnabled(true);
    history.hidden = true;
    openPanel('Add customer');
    form.elements.name.focus();
  }

  async function loadCustomers() {
    const term = search.value.trim();
    showStatus(listMessage, 'Loading customers…');
    try {
      const customers = await apiGet('customers.php' + (term ? '?q=' + encodeURIComponent(term) : ''));
      rows.replaceChildren();
      if (customers.length === 0) {
        rows.append(createEmptyRow(4, term ? 'No customers match your search.' : 'No customers saved yet.'));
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
      rows.replaceChildren();
      showMessage(listMessage, 'Could not load customers. ' + error.message, true);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      email: values.email.trim() || null,
      notes: values.notes.trim() || null,
      tags: values.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    try {
      if (values.id) {
        await apiPut('customers.php', { id: Number(values.id), ...payload });
        showMessage(formMessage, 'Customer saved.');
        await loadCustomers();
      } else {
        const created = await apiPost('customers.php', payload);
        await loadCustomers();
        await openCustomer(created.id);
        showMessage(formMessage, 'Customer added.');
      }
    } catch (error) {
      showMessage(formMessage, error.message, true);
    }
  });

  newButton.addEventListener('click', newCustomer);
  root.querySelector('#close-panel').addEventListener('click', () => {
    panel.hidden = true;
  });
  search.addEventListener('input', debounce(loadCustomers));

  if (user) {
    await loadCustomers();
    const requested = url.searchParams.get('id');
    if (requested && /^\d+$/.test(requested)) openCustomer(requested);
  }
}
