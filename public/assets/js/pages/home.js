import { apiGet } from '../api.js';
import { loadSite } from '../nav.js';
import { el, formatPeso, mapLink } from './common.js';

const SERVICE_TEXT = {
  'Gadget Repair & Troubleshooting': 'Screens, batteries, charging ports, cameras, water damage and software problems.',
  'Device Assessment & Diagnosis': 'We find the problem and recommend the right repair.',
  'Pre-owned iPhone Repair Assistance': 'Repair and warranty help for pre-owned iPhones bought from JVTEL.',
  'Customer Support & Product Assistance': 'Help with purchases, product questions, specifications and warranty concerns.',
};

async function fillStoreDetails() {
  try {
    const { business, services } = await loadSite();
    if (business.tagline) document.querySelector('#hero-tagline').textContent = business.tagline;
    document.querySelector('#store-hours').textContent = business.hours || 'Please message us for today’s hours.';
    document.querySelector('#store-address').textContent = business.address || '';
    document.querySelector('#store-phone').textContent = business.phone || '';
    document.querySelector('#map-link').href = mapLink(business.address);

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
    document.querySelector('#store-hours').textContent = 'Store details are temporarily unavailable.';
  }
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
    grid.replaceChildren(
      ...featured.map((product) => {
        const card = el('article', 'card product-card');
        if (product.image_url) {
          const img = el('img', 'product-image');
          img.src = product.image_url;
          img.alt = product.name;
          img.loading = 'lazy';
          card.append(img);
        } else {
          card.append(el('div', 'product-image-placeholder', product.brand || product.category_name || 'JVTEL'));
        }
        card.append(
          el('h3', '', product.name),
          el('p', 'muted', [product.brand, product.category_name].filter(Boolean).join(' · ')),
          el('p', 'product-price', formatPeso(product.selling_price)),
        );
        return card;
      }),
    );
    status.textContent = '';
  } catch (error) {
    status.textContent = 'Featured products could not load right now. Try the Products page.';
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
