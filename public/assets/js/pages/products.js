import { createProductCard } from '../product-card.js';
import { setupScrollTop } from '../scroll-top.js';
import { inventorySnapshot } from './inventory-snapshot.js';

const form = document.querySelector('#filter-form');
const search = document.querySelector('#search');
const sort = document.querySelector('#sort');
const min = document.querySelector('#min-price');
const max = document.querySelector('#max-price');
const status = document.querySelector('#product-message');
const list = document.querySelector('#product-list');
const chips = document.querySelector('#active-filters');
const pagination = document.querySelector('#pagination');
const filterToggle = document.querySelector('.products-filter-toggle');
filterToggle.addEventListener('click', () => {
  const wasExpanded = filterToggle.getAttribute('aria-expanded') === 'true';
  filterToggle.setAttribute('aria-expanded', String(!wasExpanded));
});
setupScrollTop('#catalog-section', '#products-title');
let page = 1;
const pageSize = 9;
const sorts = {
  name: (a, b) => a.name.localeCompare(b.name),
  price_asc: (a, b) => a.selling_price - b.selling_price,
  price_desc: (a, b) => b.selling_price - a.selling_price,
};

function addChoices(containerId, name, choices) {
  const container = document.getElementById(containerId);
  choices.forEach(choice => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox'; input.name = name; input.value = choice;
    label.append(input, document.createTextNode(' ' + choice));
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
  const caption = document.createElement('span');
  caption.textContent = 'Active filters:';
  chips.append(caption);

  active.forEach(input => {
    const label = filterLabel(input);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'products-chip';
    button.textContent = label + ' ×';
    button.setAttribute('aria-label', 'Remove filter ' + label);
    button.addEventListener('click', () => {
      if (input.type === 'checkbox') input.checked = false;
      else input.value = '';
      resetPage();
    });
    chips.append(button);
  });
}

function filterLabel(input) {
  if (input === search) return 'Search: ' + search.value.trim();
  if (input === min) return 'Min: ' + min.value;
  if (input === max) return 'Max: ' + max.value;
  return input.parentElement.textContent.trim();
}

function renderPages(total, current) {
  pagination.replaceChildren();
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return;
  function button(label, target, disabled, selected = false) {
    const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.disabled = disabled;
    if (selected) node.setAttribute('aria-current', 'page');
    node.addEventListener('click', () => { if (target !== page) { page = target; loadProducts(true); } });
    pagination.append(node);
  }
  button('Previous', current - 1, current === 1);
  const first = Math.max(1, Math.min(current - 1, pages - 2));
  for (let n = first; n <= Math.min(pages, first + 2); n++) button(String(n), n, false, n === current);
  button('Next', current + 1, current === pages);
}

function scrollToProducts() {
  status.focus({ preventScroll: true });
  const header = document.querySelector('.site-header');
  const top = document.querySelector('#catalog-section').getBoundingClientRect().top + window.scrollY - (header?.offsetHeight || 0);
  window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

function selectedChoices(name) {
  return [...form.querySelectorAll('input[name="' + name + '"]:checked')].map(input => input.value);
}

function loadProducts(scrollToCatalog = false) {
  renderChips();
  const minPrice = min.value === '' ? 0 : Number(min.value);
  const maxPrice = max.value === '' ? Infinity : Number(max.value);
  if (!min.validity.valid || !max.validity.valid || minPrice > maxPrice) {
    list.replaceChildren();
    pagination.replaceChildren();
    status.textContent = 'Enter a valid price range with the minimum at or below the maximum.';
    return;
  }

  const query = search.value.trim().toLowerCase();
  const brands = selectedChoices('brand');
  const categories = selectedChoices('category');
  const products = inventorySnapshot.filter(product =>
    (!brands.length || brands.includes(product.brand)) &&
    (!categories.length || categories.includes(product.category)) &&
    product.selling_price >= minPrice && product.selling_price <= maxPrice &&
    [product.brand, product.name, product.variant.storage].join(' ').toLowerCase().includes(query)
  );
  const compare = sorts[sort.value];
  if (compare) products.sort(compare);

  page = Math.min(page, Math.max(1, Math.ceil(products.length / pageSize)));
  const offset = (page - 1) * pageSize;
  const visible = products.slice(offset, offset + pageSize);
  list.replaceChildren(...visible.map(product => createProductCard(product)));
  status.textContent = products.length
    ? 'Showing ' + visible.length + ' of ' + products.length + ' listed items'
    : 'No products match your search.';
  renderPages(products.length, page);
  if (scrollToCatalog) scrollToProducts();
}

function resetPage() {
  page = 1;
  loadProducts();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  resetPage();
});
form.addEventListener('input', resetPage);
document.querySelector('#clear-filters').addEventListener('click', () => {
  form.reset();
  resetPage();
});

addChoices('brand-filters', 'brand', new Set(inventorySnapshot.map(product => product.brand)));
addChoices('category-filters', 'category', new Set(inventorySnapshot.map(product => product.category)));
loadProducts();
