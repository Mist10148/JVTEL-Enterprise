import { apiGet } from '../api.js';
import { showListSkeleton, clearListSkeleton } from '../loading.js';
import { createProductCard } from '../product-card.js';
import { revealOnScroll } from '../reveal.js';
import { setupScrollTop } from '../scroll-top.js';

revealOnScroll('.products-payments-logos [data-reveal]');

const form = document.querySelector('#filter-form');
const search = document.querySelector('#search');
const sort = document.querySelector('#sort');
const min = document.querySelector('#min-price');
const max = document.querySelector('#max-price');
const availability = document.querySelector('#availability');
const filterMessage = document.querySelector('#filter-message');
const retryFilters = document.querySelector('#retry-filters');
const retry = document.querySelector('#retry-products');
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
let timer;
let requestId = 0;

function addChoices(containerId, name, choices) {
  const container = document.getElementById(containerId);
  // Clear old choices first, so pressing Retry does not list every brand twice.
  container.replaceChildren();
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
  if (availability.value) active.push(availability);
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
  if (input === availability) return availability.selectedOptions[0].textContent;
  return input.parentElement.textContent.trim();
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

function catalogParams() {
  const params = new URLSearchParams({
    view: 'catalog',
    page: String(page),
    sort: sort.value,
  });
  for (const [key, value] of [
    ['q', search.value.trim()],
    ['min_price', min.value],
    ['max_price', max.value],
    ['availability', availability.value],
  ]) {
    if (value !== '') params.set(key, value);
  }
  for (const input of form.querySelectorAll('input[type="checkbox"]:checked')) {
    params.append(input.name + '[]', input.value);
  }
  return params;
}

async function loadProducts(scrollToCatalog = false) {
  const currentRequest = ++requestId;
  renderChips();
  retry.hidden = true;
  pagination.replaceChildren();
  const reversedRange = min.value !== '' && max.value !== '' && Number(min.value) > Number(max.value);
  if (!min.validity.valid || !max.validity.valid || reversedRange) {
    list.replaceChildren();
    clearListSkeleton(list, status);
    status.textContent = 'Enter a valid price range with the minimum at or below the maximum.';
    return;
  }

  showListSkeleton(list, status, 9, 'Loading products', true);

  try {
    const data = await apiGet('products.php?' + catalogParams());
    // A slower search response must never replace the latest results.
    if (currentRequest !== requestId) return;
    page = data.page;
    list.replaceChildren(...data.items.map(product => createProductCard(product)));
    status.textContent = data.total
      ? 'Showing ' + data.items.length + ' of ' + data.total + ' listed items'
      : 'No products match your search.';
    renderPages(data.total, page, data.page_size);
    clearListSkeleton(list, status);
    if (scrollToCatalog) scrollToProducts();
  } catch (error) {
    if (currentRequest !== requestId) return;
    list.replaceChildren();
    status.textContent = 'Products could not load right now.';
    clearListSkeleton(list, status);
    retry.hidden = false;
  }
}

async function loadFilterChoices() {
  filterMessage.hidden = true;
  retryFilters.hidden = true;
  try {
    const filters = await apiGet('products.php?view=filters');
    addChoices('brand-filters', 'brand', filters.brands.map(brand => ({ value: brand, label: brand })));
    addChoices('category-filters', 'category', filters.categories.map(category => ({
      value: category.id,
      label: category.name,
    })));
  } catch (error) {
    filterMessage.textContent = 'Brand and category filters are unavailable.';
    filterMessage.hidden = false;
    retryFilters.hidden = false;
  }
}

function resetPage() {
  clearTimeout(timer);
  page = 1;
  loadProducts();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  resetPage();
});
form.addEventListener('input', () => {
  clearTimeout(timer);
  requestId++;
  timer = setTimeout(resetPage, 300);
});
document.querySelector('#clear-filters').addEventListener('click', () => {
  form.reset();
  resetPage();
});
retryFilters.addEventListener('click', loadFilterChoices);
retry.addEventListener('click', () => loadProducts());

loadFilterChoices();
loadProducts();
