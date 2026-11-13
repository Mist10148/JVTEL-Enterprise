import { apiGet } from '../api.js';

const filterForm = document.querySelector('#filter-form');
const searchInput = document.querySelector('#search');
const brandFilter = document.querySelector('#brand-filter');
const categoryFilter = document.querySelector('#category-filter');
const minPriceInput = document.querySelector('#min-price');
const maxPriceInput = document.querySelector('#max-price');
const availabilityFilter = document.querySelector('#availability-filter');
const productList = document.querySelector('#product-list');
const message = document.querySelector('#product-message');

let loadCounter = 0;
let searchTimer = null;

function formatPeso(amount) {
  return '₱' + Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

function createProductImage(product) {
  // Keep products without photos visible with a placeholder.
  if (!product.image_url) {
    const placeholder = document.createElement('div');
    placeholder.className = 'product-image-placeholder';
    placeholder.textContent = 'No photo yet';
    return placeholder;
  }

  const image = document.createElement('img');
  image.className = 'product-image';
  image.src = product.image_url;
  image.alt = product.name;

  // Defer off-screen images to reduce initial loading work.
  image.loading = 'lazy';
  image.addEventListener('error', function () {
    const placeholder = document.createElement('div');
    placeholder.className = 'product-image-placeholder';
    placeholder.textContent = 'Photo unavailable';
    image.replaceWith(placeholder);
  }, { once: true });
  return image;
}

function createVariantBadges(variant) {
  const list = document.createElement('div');
  list.className = 'product-variants';

  Object.values(variant || {}).forEach(function (value) {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = value;
    list.append(badge);
  });
  return list;
}

// Build elements with textContent so product data is displayed as text, not HTML.
function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'card product-card';

  const title = document.createElement('h2');
  title.textContent = product.name;

  const brandLine = document.createElement('p');
  brandLine.className = 'text-muted';

  // Omit missing values so the separator appears only between available details.
  brandLine.textContent = [product.brand, product.category_name].filter(Boolean).join(' · ');

  const price = document.createElement('p');
  price.className = 'product-price';
  price.textContent = formatPeso(product.selling_price);

  const stock = document.createElement('p');
  stock.className = product.in_stock ? 'stock-in' : 'stock-out';
  stock.textContent = product.in_stock ? 'In stock' : 'Out of stock';

  card.append(createProductImage(product), title, brandLine, createVariantBadges(product.variant), price, stock);
  return card;
}

function readFilters() {
  const filters = new URLSearchParams();
  const values = {
    q: searchInput.value.trim(),
    brand: brandFilter.value,
    category_id: categoryFilter.value,
    min_price: minPriceInput.value,
    max_price: maxPriceInput.value,
    availability: availabilityFilter.value,
  };

  // Leave empty filters out and let URLSearchParams encode the supplied values.
  Object.entries(values).forEach(function ([name, value]) {
    if (value !== '') {
      filters.set(name, value);
    }
  });
  return filters;
}

async function loadProducts() {
  // Track request order because searches can finish in a different order than they started.
  const thisLoad = ++loadCounter;
  message.textContent = 'Loading products…';
  message.className = 'text-muted';

  try {
    const minimum = minPriceInput.value;
    const maximum = maxPriceInput.value;
    if (!minPriceInput.validity.valid || !maxPriceInput.validity.valid
        || (minimum !== '' && maximum !== '' && Number(minimum) > Number(maximum))) {
      productList.replaceChildren();
      message.textContent = 'Enter a valid price range with the minimum at or below the maximum.';
      message.className = 'text-danger';
      return;
    }

    const products = await apiGet('products.php?' + readFilters());

    // A newer search already started, so this answer is out of date.
    if (thisLoad !== loadCounter) {
      return;
    }

    productList.replaceChildren(...products.map(createProductCard));
    message.textContent = products.length === 0 ? 'No products match your search.' : products.length + (products.length === 1 ? ' product found.' : ' products found.');
  } catch (error) {
    // An older request's failure must not replace the latest search results.
    if (thisLoad !== loadCounter) {
      return;
    }

    productList.replaceChildren();
    message.textContent = 'We could not load our products right now. Please try again in a moment.';
    message.className = 'text-danger';
  }
}

async function loadFilterChoices() {
  try {
    const choices = await apiGet('products.php?view=filters');

    choices.brands.forEach(function (brand) {
      brandFilter.append(new Option(brand, brand));
    });
    choices.categories.forEach(function (category) {
      categoryFilter.append(new Option(category.name, category.id));
    });
  } catch (error) {
    // The product list still works without the brand and category choices.
  }
}

filterForm.addEventListener('submit', function (event) {
  event.preventDefault();
  loadProducts();
});

// Wait for a pause in input to avoid sending a request for every keystroke.
filterForm.addEventListener('input', function () {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadProducts, 300);
});

document.querySelector('#clear-filters').addEventListener('click', function () {
  filterForm.reset();
  loadProducts();
});

await loadFilterChoices();
await loadProducts();