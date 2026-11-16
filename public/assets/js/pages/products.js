import { apiGet } from '../api.js';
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
let requestId = 0;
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

function params() {
  const query = new URLSearchParams({ view: 'catalog', page: String(page), sort: sort.value });
  if (search.value.trim()) query.set('q', search.value.trim());
  for (const name of ['brand', 'category', 'condition']) form.querySelectorAll(`input[name="${name}"]:checked`).forEach(input => query.append(name + '[]', input.value));
  if (min.value) query.set('min_price', min.value);
  if (max.value) query.set('max_price', max.value);
  if (stock.checked) query.set('in_stock', '1');
  return query;
}

function renderPages(total, current, pageSize, demo = false) {
  pagination.replaceChildren();
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return;
  function button(label, target, disabled, selected = false) {
    const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.disabled = disabled;
    if (selected) node.setAttribute('aria-current', 'page');
    node.addEventListener('click', () => { if (target !== page) { page = target; if (demo) { renderDemoPage(); scrollToProducts(); } else loadProducts(true); } });
    pagination.append(node);
  }
  button('< Prev', current - 1, current === 1);
  const first = Math.max(1, Math.min(current - 1, pages - 2));
  for (let n = first; n <= Math.min(pages, first + 2); n++) button(String(n), n, false, n === current);
  button('Next >', current + 1, current === pages);
}

function renderDemoPage() {
  list.replaceChildren(...Array.from({ length: 9 }, (_, i) => createProductCard({ name: 'Sample gadget ' + ((page - 1) * 9 + i + 1), brand: 'JVTEL' }, true, true)));
  renderPages(27, page, 9, true);
}

function showDemo() {
  page = 1;
  if (!document.querySelector('#brand-filters input')) addChoices('brand-filters', 'brand', ['Apple', 'Samsung', 'OPPO', 'vivo', 'realme', 'Xiaomi / Redmi', 'Infinix', 'TECNO', 'itel', 'Nubia', 'Honor'].map(label => ({ value: label, label })));
  if (!document.querySelector('#category-filters input')) addChoices('category-filters', 'category', ['Smartphones', 'Tablets', 'Other gadgets'].map(label => ({ value: label, label })));
  chips.replaceChildren();
  form.querySelectorAll('input, select, #clear-filters').forEach(control => { control.disabled = true; });
  status.textContent = 'Sample cards and placeholder prices shown; live products and filters are unavailable.';
  renderDemoPage();
}

function scrollToProducts() {
  status.focus({ preventScroll: true });
  const header = document.querySelector('.site-header');
  const top = document.querySelector('#catalog-section').getBoundingClientRect().top + window.scrollY - (header?.offsetHeight || 0);
  window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

async function loadProducts(scrollToCatalog = false) {
  const current = ++requestId;
  renderChips();
  if (!min.validity.valid || !max.validity.valid || (min.value !== '' && max.value !== '' && Number(min.value) > Number(max.value))) {
    list.replaceChildren(); pagination.replaceChildren(); status.textContent = 'Enter a valid price range with the minimum at or below the maximum.'; return;
  }
  status.textContent = 'Loading products...';
  try {
    const data = await apiGet('products.php?' + params());
    if (current !== requestId) return;
    page = data.page;
    list.replaceChildren(...data.items.map(product => createProductCard(product)));
    status.textContent = data.total ? `Showing ${data.items.length} of ${data.total} products` : 'No products match your search.';
    renderPages(data.total, page, data.page_size);
    if (scrollToCatalog) scrollToProducts();
  } catch (error) { if (current === requestId) showDemo(); }
}

form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); page = 1; loadProducts(); });
form.addEventListener('input', () => { clearTimeout(timer); page = 1; ++requestId; timer = setTimeout(loadProducts, 300); });
document.querySelector('#clear-filters').addEventListener('click', () => { clearTimeout(timer); form.reset(); page = 1; loadProducts(); });

try {
  const choices = await apiGet('products.php?view=filters');
  addChoices('brand-filters', 'brand', choices.brands.map(brand => ({ value: brand, label: brand })));
  addChoices('category-filters', 'category', choices.categories.map(category => ({ value: category.id, label: category.name })));
} catch (error) {
  // Catalog request below will show the unavailable state if the database is down.
}
loadProducts();
