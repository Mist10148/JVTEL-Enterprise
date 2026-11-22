// Customer search-and-select field used by POS and repair intake, so staff pick a
// customer by name or phone instead of typing a database ID.
//
// Markup:  <div data-customer-picker data-input-id="customer-id" data-label="Customer"></div>
// The selected ID is kept in a hidden input with the given id (and name="customer_id").
import { apiGet, apiPost, can } from '../api.js';
import { debounce } from './ui-helpers.js';

export function mountCustomerPicker(root, get = apiGet) {
  const inputId = root.dataset.inputId || 'customer-id';
  const labelText = root.dataset.label || 'Customer (optional)';
  root.classList.add('customer-picker', 'admin-field');

  const hidden = document.createElement('input');
  hidden.type = 'hidden';
  hidden.id = inputId;
  hidden.name = 'customer_id';

  const label = document.createElement('label');
  label.htmlFor = inputId + '-search';
  label.textContent = labelText;

  const search = document.createElement('input');
  search.type = 'search';
  search.id = inputId + '-search';
  search.placeholder = 'Search name or phone · blank for walk-in';
  search.autocomplete = 'off';
  search.setAttribute('aria-controls', inputId + '-results');

  const chosen = document.createElement('div');
  chosen.className = 'customer-picker-chosen';
  chosen.hidden = true;
  const chosenText = document.createElement('span');
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'btn btn-small';
  clear.textContent = 'Change';
  chosen.append(chosenText, clear);

  const results = document.createElement('ul');
  results.id = inputId + '-results';
  results.className = 'customer-picker-results';
  results.hidden = true;

  const status = document.createElement('p');
  status.className = 'admin-hint';
  status.setAttribute('role', 'status');

  root.replaceChildren(label, hidden, search, chosen, results, status);
  let lookupRequest = 0;

  function choose(customer) {
    lookupRequest++;
    hidden.value = customer.id;
    chosenText.textContent = customer.name + (customer.phone ? ' · ' + customer.phone : '');
    chosen.hidden = false;
    search.hidden = true;
    results.hidden = true;
    status.textContent = '';
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function reset() {
    lookupRequest++;
    hidden.value = '';
    chosen.hidden = true;
    search.hidden = false;
    search.value = '';
    results.hidden = true;
    status.textContent = '';
  }

  clear.addEventListener('click', () => {
    reset();
    search.focus();
  });

  function option(text, onPick, extraClass = '') {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'customer-picker-option ' + extraClass;
    button.textContent = text;
    button.addEventListener('click', onPick);
    item.append(button);
    return item;
  }

  async function lookup() {
    const request = ++lookupRequest;
    const term = search.value.trim();
    if (term.length < 2) {
      results.hidden = true;
      status.textContent = '';
      return;
    }
    try {
      const customers = await get('customers.php?q=' + encodeURIComponent(term));
      if (request !== lookupRequest) return;
      results.replaceChildren(
        ...customers.slice(0, 8).map((customer) =>
          option(customer.name + (customer.phone ? ' · ' + customer.phone : ''), () => choose(customer)),
        ),
      );
      if (can('customers', 'create')) {
        results.append(option('+ Add "' + term + '" as a new customer', () => addCustomer(term), 'is-add'));
      }
      results.hidden = results.children.length === 0;
      status.textContent = customers.length ? '' : 'No saved customer matches.';
    } catch (error) {
      if (request !== lookupRequest) return;
      results.hidden = true;
      status.textContent = 'Customer search is unavailable: ' + error.message;
    }
  }

  // Small inline form so a new customer can be saved without leaving the sale.
  function addCustomer(name) {
    const item = document.createElement('li');
    item.className = 'customer-picker-new';
    const phone = document.createElement('input');
    phone.type = 'tel';
    phone.maxLength = 40;
    phone.placeholder = 'Phone (optional)';
    phone.setAttribute('aria-label', 'Phone number for ' + name);
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn btn-primary btn-small';
    save.textContent = 'Save customer';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-small';
    cancel.textContent = 'Cancel';
    const title = document.createElement('strong');
    title.textContent = 'New customer: ' + name;
    item.append(title, phone, save, cancel);
    results.replaceChildren(item);
    phone.focus();

    cancel.addEventListener('click', () => {
      results.hidden = true;
      search.focus();
    });
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        const customer = await apiPost('customers.php', { name, phone: phone.value.trim() || null });
        choose(customer);
      } catch (error) {
        status.textContent = error.message;
        save.disabled = false;
      }
    });
  }

  const lookupAfterTyping = debounce(lookup, 250);
  search.addEventListener('input', () => {
    lookupRequest++;
    results.hidden = true;
    lookupAfterTyping();
  });
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') results.hidden = true;
  });

  // Lets the page clear the picker after a completed sale or intake.
  root.resetPicker = reset;
  return root;
}

export function mountCustomerPickers(scope = document, get = apiGet) {
  scope.querySelectorAll('[data-customer-picker]').forEach((root) => mountCustomerPicker(root, get));
}
