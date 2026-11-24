import { apiPost, apiPut, can } from '../api.js';
import { makeSkeleton } from '../loading.js';
import { formatPeso, formatDate, formatDateTime, statusLabel } from './format.js';
import { showMessage, showStatus, createCell, createEmptyRow, debounce } from './ui-helpers.js';
import { attachPhoneValidation } from '../phone-validation.js';

export async function mountPage(root, { apiGet, url }) {
  const search = root.querySelector('#customer-search');
  const rows = root.querySelector('#customer-rows');
  const listMessage = root.querySelector('#list-message');
  const panel = root.querySelector('#customer-panel');
  const form = root.querySelector('#customer-form');
  attachPhoneValidation(form.elements.phone);
  const formMessage = root.querySelector('#form-message');
  const save = root.querySelector('#save-customer');
  const panelTitle = root.querySelector('#panel-title');
  const panelMeta = root.querySelector('#panel-meta');
  const panelAvatar = root.querySelector('#panel-avatar');
  const history = root.querySelector('#customer-history');
  const tabs = root.querySelector('#customer-tabs');
  const tabButtons = [...tabs.querySelectorAll('[role="tab"]')];
  const newButton = root.querySelector('#new-customer');

  const canCreate = can('customers', 'create');
  const canEdit = can('customers', 'edit');
  newButton.hidden = !canCreate;
  let detailRequest = 0;
  let listRequest = 0;
  let canSave = false;
  let saving = false;
  let selectedId = null;

  function parseTags(tags) {
    if (Array.isArray(tags)) return tags;
    try {
      const parsed = JSON.parse(tags || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  // "Main line" with an optional muted line underneath
  function stacked(main, sub) {
    const wrap = document.createElement('span');
    const top = document.createElement('span');
    top.className = 'cell-main';
    top.textContent = main;
    wrap.append(top);
    if (sub) {
      const bottom = document.createElement('span');
      bottom.className = 'cell-sub';
      bottom.textContent = sub;
      wrap.append(bottom);
    }
    return wrap;
  }

  function listItems(target, items, describe, emptyText) {
    target.replaceChildren(
      ...(items.length
        ? items.map((item) => {
            const li = document.createElement('li');
            const content = describe(item);
            if (Array.isArray(content)) li.append(...content);
            else if (content instanceof Node) li.append(content);
            else li.textContent = content;
            return li;
          })
        : [Object.assign(document.createElement('li'), { className: 'muted', textContent: emptyText })]),
    );
  }

  function setFormEnabled(enabled) {
    canSave = enabled;
    form.querySelectorAll('input, textarea').forEach((field) => {
      field.disabled = !enabled;
    });
    save.disabled = !enabled || saving;
  }

  // Tabs (Details / Purchases & warranties)
  function selectTab(which, moveFocus = false) {
    tabButtons.forEach((button) => {
      const selected = button.id === 'tab-' + which;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && moveFocus) button.focus();
    });
    form.hidden = which !== 'details';
    history.hidden = which !== 'history';
  }

  // Tabs only make sense for a saved customer; a new one has no history yet
  function showTabs(show) {
    tabs.hidden = !show;
    if (!show) history.hidden = true;
  }

  tabButtons.forEach((button, index) => {
    button.addEventListener('click', () => selectTab(button.id.replace('tab-', '')));
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = tabButtons[(index + (event.key === 'ArrowRight' ? 1 : tabButtons.length - 1)) % tabButtons.length];
      selectTab(next.id.replace('tab-', ''), true);
    });
  });

  // Customer panel
  function markSelected() {
    rows.querySelectorAll('tr[data-id]').forEach((row) => {
      row.classList.toggle('is-selected', row.dataset.id === String(selectedId));
    });
  }

  function openPanel(title) {
    panel.hidden = false;
    panelTitle.textContent = title;
    showStatus(formMessage, '');
    // Side by side on wide screens; stacked below the list on narrow ones, so bring it into view
    if (window.matchMedia('(max-width: 1100px)').matches) panel.scrollIntoView({ block: 'start' });
  }

  function closePanel() {
    detailRequest++;
    panel.hidden = true;
    selectedId = null;
    markSelected();
  }

  function setPanelMeta(customer) {
    panelMeta.replaceChildren();
    if (customer.created_at) {
      panelMeta.append('Customer since ' + formatMonthYear(customer.created_at));
    }
    parseTags(customer.tags).forEach((tag) => {
      if (panelMeta.childNodes.length) panelMeta.append(' ');
      const chip = document.createElement('span');
      chip.className = 'tag';
      chip.textContent = tag;
      panelMeta.append(chip);
    });
  }

  async function openCustomer(id) {
    const request = ++detailRequest;
    selectedId = Number(id);
    markSelected();
    panel.querySelectorAll('.skeleton-layout').forEach((skeleton) => skeleton.remove());
    const skeleton = makeSkeleton(1, 'table');
    openPanel('Customer details');
    panelAvatar.textContent = '';
    panelMeta.replaceChildren();
    panel.setAttribute('aria-busy', 'true');
    showTabs(false);
    form.hidden = true;
    form.before(skeleton);
    showStatus(formMessage, 'Loading customer details');
    formMessage.classList.add('sr-only');
    setFormEnabled(false);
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
      panelAvatar.textContent = initials(customer.name);
      setPanelMeta(customer);

      listItems(root.querySelector('#history-sales'), customer.sales, (sale) => {
        const summary = stacked(sale.receipt_no, formatDateTime(sale.created_at));
        // Technicians can view customers but not receipts, so only link when the receipt will open
        if (can('sales', 'view')) {
          const link = document.createElement('a');
          link.href = 'receipt.html?id=' + encodeURIComponent(sale.id);
          link.append(summary);
          link.setAttribute('aria-label', 'Receipt ' + sale.receipt_no + ', ' + formatPeso(sale.total));
          const amount = document.createElement('strong');
          amount.textContent = formatPeso(sale.total);
          return [link, amount];
        }
        const amount = document.createElement('strong');
        amount.textContent = formatPeso(sale.total);
        return [summary, amount];
      }, 'No purchases yet.');

      listItems(root.querySelector('#history-warranties'), customer.warranties, (w) => {
        const title = w.coverage || statusLabel(w.source_type);
        const detail = [
          w.serial_or_imei ? 'IMEI ' + w.serial_or_imei : w.receipt_no,
          (isExpired(w.ends_on) ? 'ended ' : 'ends ') + formatDate(w.ends_on),
        ].filter(Boolean).join(' · ');
        return [stacked(title, detail), warrantyBadge(w.ends_on)];
      }, 'No warranties.');

      showTabs(true);
      selectTab('details');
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
    selectedId = null;
    markSelected();
    panel.querySelectorAll('.skeleton-layout').forEach((skeleton) => skeleton.remove());
    panel.removeAttribute('aria-busy');
    formMessage.classList.remove('sr-only');
    form.hidden = false;
    form.reset();
    form.elements.id.value = '';
    setFormEnabled(true);
    showTabs(false);
    openPanel('New customer');
    panelAvatar.textContent = '+';
    panelMeta.textContent = 'Fill in at least a name.';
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
        row.dataset.id = customer.id;
        const nameCell = document.createElement('td');
        const person = document.createElement('div');
        person.className = 'person';
        const avatar = document.createElement('span');
        avatar.className = 'avatar';
        avatar.setAttribute('aria-hidden', 'true');
        avatar.textContent = initials(customer.name);

        // The name is a real button so the row works with a keyboard; the whole row is also clickable
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'link-button cell-main';
        open.textContent = customer.name;
        open.addEventListener('click', () => openCustomer(customer.id));
        const text = document.createElement('span');
        const email = document.createElement('span');
        email.className = 'cell-sub';
        email.textContent = customer.email || 'No email';
        text.append(open, email);
        person.append(avatar, text);
        nameCell.append(person);

        row.addEventListener('click', (event) => {
          if (!event.target.closest('button, a')) openCustomer(customer.id);
        });
        row.append(nameCell, createCell(customer.phone), createCell(customer.sale_count, 'num'));
        rows.append(row);
      });
      markSelected();
      showStatus(listMessage, customers.length + (customers.length === 1 ? ' customer' : ' customers'));
    } catch (error) {
      if (request !== listRequest) return;
      rows.replaceChildren();
      showMessage(listMessage, 'Could not load customers. ' + error.message, true);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.elements.phone.checkValidity()) {
      form.elements.phone.reportValidity();
      return;
    }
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
        if (request === detailRequest) {
          showMessage(formMessage, 'Customer saved.');
          panelTitle.textContent = payload.name;
          panelAvatar.textContent = initials(payload.name);
        }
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
  root.querySelector('#close-panel').addEventListener('click', closePanel);
  root.querySelector('#cancel-customer').addEventListener('click', closePanel);
  const searchCustomers = debounce(loadCustomers);
  search.addEventListener('input', () => {
    listRequest++;
    searchCustomers();
  });

  const requested = url.searchParams.get('id');
  const loadDetails = requested && /^\d+$/.test(requested);
  await Promise.all([loadCustomers(), loadDetails ? openCustomer(requested) : null]);
}

function isExpired(endsOn) {
  if (!endsOn) return false;
  const [y, m, d] = String(endsOn).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(y, m - 1, d) < today;
}

function warrantyBadge(endsOn) {
  const badge = document.createElement('span');
  const expired = isExpired(endsOn);
  badge.className = 'badge ' + (expired ? 'badge-danger' : 'badge-success');
  badge.textContent = expired ? 'Expired' : 'Active';
  return badge;
}

function formatMonthYear(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(date);
}
