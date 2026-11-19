import { inventorySnapshot } from './inventory-snapshot.js';
import { createProductCard } from '../product-card.js';
import { setupScrollTop } from '../scroll-top.js';

const form = document.querySelector('#filter-form');
const search = document.querySelector('#search');
const sort = document.querySelector('#sort');
const min = document.querySelector('#min-price');
const max = document.querySelector('#max-price');
const stock = document.querySelector('#in-stock');
const status = document.querySelector('#product-message');
const list = document.querySelector('#product-list');
const chips = document.querySelector('#active-filters');
const pagination = document.querySelector('#pagination');
const filterPanel = document.querySelector('#filter-panel');
const mobile = window.matchMedia('(max-width: 760px)');
filterPanel.open = !mobile.matches;
setupScrollTop('#catalog-section', '#products-title');
let page = 1;
let timer;

function addChoices(containerId, name, choices) {
  const container = document.getElementById(containerId);
  choices.forEach(choice => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox'; input.name = name; input.value = String(choice.value);
    label.append(input, document.createTextNode(' ' + choice.label));
    container.append(label);
  });
}

function renderChips() {
  chips.replaceChildren();
  const active = [...form.querySelectorAll('input[type="checkbox"]:checked')];
  if (search.value.trim()) active.unshift(search);
  if (min.value) active.push(min);
  if (max.value) active.push(max);
  if (!active.length) return;
  const caption = document.createElement('span'); caption.textContent = 'Active filters:'; chips.append(caption);
  active.forEach(input => {
    const label = input === search ? 'Search: ' + search.value.trim() : input === min ? 'Min: ' + min.value : input === max ? 'Max: ' + max.value : input === stock ? 'In stock' : input.parentElement.textContent.trim();
    const button = document.createElement('button'); button.type = 'button'; button.className = 'products-chip'; button.textContent = label + ' ×'; button.setAttribute('aria-label', 'Remove filter ' + label);
    button.addEventListener('click', () => { if (input.type === 'checkbox') input.checked = false; else input.value = ''; page = 1; loadProducts(); });
    chips.append(button);
  });
}

function renderPages(total, current, pageSize) {
  pagination.replaceChildren();
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return;
  function button(label, target, disabled, selected = false) {
    const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.disabled = disabled;
    if (selected) node.setAttribute('aria-current', 'page');
    node.addEventListener('click', () => { if (target !== page) { page = target; loadProducts(true); } });
    pagination.append(node);
  }
  button('< Prev', current - 1, current === 1);
  const first = Math.max(1, Math.min(current - 1, pages - 2));
  for (let n = first; n <= Math.min(pages, first + 2); n++) button(String(n), n, false, n === current);
  button('Next >', current + 1, current === pages);
}

function scrollToProducts() {
  status.focus({ preventScroll: true });
  const header = document.querySelector('.site-header');
  const top = document.querySelector('#catalog-section').getBoundingClientRect().top + window.scrollY - (header?.offsetHeight || 0);
  window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

function loadProducts(scrollToCatalog = false) {
  renderChips();
  if (!min.validity.valid || !max.validity.valid || (min.value !== '' && max.value !== '' && Number(min.value) > Number(max.value))) {
    list.replaceChildren(); pagination.replaceChildren(); status.textContent = 'Enter a valid price range with the minimum at or below the maximum.'; return;
  }
  const selected = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);
  const brands = selected('brand');
  const categories = selected('category');
  const term = search.value.trim().toLowerCase();
  const items = inventorySnapshot.filter(product =>
    (!term || `${product.brand} ${product.name} ${product.variant.Storage}`.toLowerCase().includes(term)) &&
    (!brands.length || brands.includes(product.brand)) &&
    (!categories.length || categories.includes(product.category)) &&
    (!min.value || product.selling_price >= Number(min.value)) &&
    (!max.value || product.selling_price <= Number(max.value))
  );
  if (sort.value === 'name') items.sort ( (a, b) => (a.brand + ' ' + a.name).localeCompare(b.brand + ' ' + b.name));
  if (sort.value === 'price_asc') items.sort((a, b) => a.selling_price - b.selling_price);
  if (sort.value === 'price_desc') items.sort((a, b) => b.selling_price - a.selling_price);
  const pageSize = 9;
  page = Math.min(page, Math.max(1, Math.ceil(items.length / pageSize)));
  const visible = items.slice((page - 1) * pageSize, page * pageSize);
  list.replaceChildren(...visible.map(product => createProductCard(product)));
  status.textContent = items.length ? `Showing ${visible.length} of ${items.length} listed items` : 'No products match your search.';
  renderPages(items.length, page, pageSize);
  if (scrollToCatalog) scrollToProducts();
}

form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); page = 1; loadProducts(); });
form.addEventListener('input', () => { clearTimeout(timer); page = 1; timer = setTimeout(loadProducts, 300); });
document.querySelector('#clear-filters').addEventListener('click', () => { clearTimeout(timer); form.reset(); page = 1; loadProducts(); });

addChoices('brand-filters', 'brand', [...new Set(inventorySnapshot.map(product => product.brand))].map(brand => ({ value: brand, label: brand })));
addChoices('category-filters', 'category', [...new Set(inventorySnapshot.map(product => product.category))].map(category => ({ value: category, label: category })));
loadProducts();
