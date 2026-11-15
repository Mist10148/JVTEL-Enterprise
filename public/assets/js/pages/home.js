import { apiGet } from '../api.js';
import { loadSite } from '../nav.js';
import { el, formatPeso } from './common.js';

const SERVICE_TEXT = {
  'Gadget Repair & Troubleshooting': 'Screens, batteries, charging ports, cameras, water damage and software problems.',
  'Device Assessment & Diagnosis': 'We find the problem and recommend the right repair.',
  'Pre-owned iPhone Repair Assistance': 'Repair and warranty help for pre-owned iPhones bought from JVTEL.',
  'Customer Support & Product Assistance': 'Help with purchases, product questions, specifications and warranty concerns.',
};

async function fillStoreDetails() {
  try {
    const { services } = await loadSite();
    const list = document.querySelector('#service-cards');
    if (services.length) {
      list.replaceChildren(
        ...services.map((service) => {
          const card = el('article', 'card');
          card.append(el('h3', '', service.name), el('p', 'muted', SERVICE_TEXT[service.name] || 'Ask us about this service.'));
          return card;
        }),
      );
    }
  } catch (error) {
    /* Keep the static service cards when the API is unavailable. */
  }
}

// This card uses only public product fields; sample cards never advertise stock or prices.
function createFeaturedCard(product, demo = false) {
  const card = el('article', 'catalog-card');
  const imageArea = el('div', 'catalog-card-image');
  const placeholder = () => el('span', 'catalog-card-placeholder', demo ? 'Sample image' : 'Photo unavailable');
  if (product.image_url) {
    const img = el('img');
    img.src = product.image_url;
    img.alt = product.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => imageArea.replaceChildren(placeholder()), { once: true });
    imageArea.append(img);
  } else imageArea.append(placeholder());
  const badges = el('div', 'catalog-card-badges');
  if (demo) badges.append(el('span', 'catalog-badge catalog-badge-demo', 'Demo'));
  else if (product.in_stock) badges.append(el('span', 'catalog-badge catalog-badge-stock', 'In stock'));
  card.append(imageArea, badges);
  if (product.brand) card.append(el('p', 'catalog-card-brand', product.brand));
  card.append(el('h3', 'catalog-card-name', product.name));
  const details = Object.values(product.variant || {}).filter(value => typeof value === 'string' || typeof value === 'number');
  if (details.length) card.append(el('p', 'catalog-card-description', details.join(' | ')));
  const footer = el('div', 'catalog-card-footer');
  footer.append(el('span', 'catalog-card-price', demo ? 'Price on request' : formatPeso(product.selling_price)));
  const inquiry = el('a', 'btn general-button general-button-outline catalog-card-button', 'Inquire');
  inquiry.href = 'contact.html';
  inquiry.setAttribute('aria-label', demo ? 'Contact JVTEL about products' : 'Inquire about ' + product.name);
  footer.append(inquiry);
  card.append(footer);
  return card;
}

async function loadFeatured() {
  const grid = document.querySelector('#featured-products');
  const status = document.querySelector('#featured-status');
  try {
    const products = await apiGet('products.php?availability=in_stock');
    const featured = products.slice(0, 4);
    if (featured.length === 0) {
      status.textContent = 'New stock is on the way. Visit the store or message us.';
      return;
    }
    grid.replaceChildren(...featured.map(product => createFeaturedCard(product)));
    status.textContent = '';
  } catch (error) {
    status.textContent = 'Sample cards shown while featured products are unavailable.';
    const samples = Array.from({ length: 4 }, (_, index) => ({ name: 'Sample gadget ' + (index + 1), brand: 'JVTEL' }));
    grid.replaceChildren(...samples.map(product => createFeaturedCard(product, true)));
  }
}

async function loadReviews() {
  const target = document.querySelector('#home-reviews');
  if (!target) return;
  try {
    const reviews = await apiGet('testimonials.php?limit=3');
    if (!reviews.length) return;
    target.replaceChildren(
      ...reviews.map((review) => {
        const card = el('figure', 'card testimonial-card');
        const quote = el('blockquote', '', '“' + review.message + '”');
        const caption = el('figcaption', 'muted');
        caption.append(el('span', 'stars', '★'.repeat(review.rating)), document.createTextNode(' ' + review.customer_name));
        card.append(quote, caption);
        return card;
      }),
    );
    target.closest('section').hidden = false;
  } catch (error) {
    /* Reviews are optional on Home. */
  }
}

fillStoreDetails();
loadFeatured();
loadReviews();
