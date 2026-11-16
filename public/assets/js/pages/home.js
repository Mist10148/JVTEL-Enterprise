import { apiGet } from '../api.js';
import { loadSite } from '../nav.js';
import { el, formatPeso, mapLink } from './common.js';

// Fallback prices mirror the documented repair list; live settings take precedence.
const FEATURED_REPAIRS = [
  { name: 'LCD/Screen Replacement', description: 'Replacement of cracked, damaged, or unresponsive phone screens.', starting_price: 1000, icon: 'screen' },
  { name: 'Battery Replacement', description: 'Replacing batteries that drain quickly, overheat, or fail to hold a charge.', starting_price: 900, icon: 'battery' },
  { name: 'Charging Port Repair', description: 'Repairing loose, damaged, or malfunctioning charging ports.', starting_price: 650, icon: 'charging' },
  { name: 'Water Damage Repair', description: 'Diagnosing and attempting to repair devices exposed to water or liquids.', starting_price: 600, icon: 'water' },
  { name: 'Software Troubleshooting', description: 'Fixing system errors, software glitches, freezing, and boot loops.', starting_price: 800, icon: 'software' },
  { name: 'Camera Repair', description: 'Repairing or replacing malfunctioning front or rear cameras.', starting_price: 600, icon: 'camera' },
];
const REPAIR_ICONS = {
  screen: '<rect x="7" y="2" width="14" height="28" rx="2"/><path d="M11 5h6M13 27h2"/>',
  battery: '<rect x="3" y="9" width="23" height="14" rx="2"/><path d="M26 13h3v6h-3"/>',
  charging: '<path d="M18 2 7 17h8l-2 13 12-17h-8z"/>',
  water: '<path d="M16 2S7 13 7 20a9 9 0 0 0 18 0c0-7-9-18-9-18z"/><path d="M11 20a5 5 0 0 0 5 5"/>',
  software: '<rect x="3" y="5" width="26" height="19" rx="2"/><path d="M1 27h30M13 11l-3 3 3 3m6-6 3 3-3 3m-2-8-2 10"/>',
  camera: '<path d="M4 10h5l2-3h10l2 3h5a2 2 0 0 1 2 2v13H2V12a2 2 0 0 1 2-2z"/><circle cx="16" cy="17" r="5"/>',
};
const repairPrice = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });

function createRepairCard(repair, iconName) {
  const card = el('article', 'service-card');
  const icon = el('div', 'service-card-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + REPAIR_ICONS[iconName] + '</svg>';
  card.append(icon, el('h3', 'service-card-title', repair.name), el('p', 'service-card-description', repair.description));
  const footer = el('div', 'service-card-footer');
  const price = el('div', 'service-card-pricing');
  price.append(el('span', 'service-card-price-label', 'Starts at'), el('p', 'service-card-price', repairPrice.format(Number(repair.starting_price))));
  const inquiry = el('a', 'service-card-inquire', 'Inquire \u2192');
  inquiry.href = 'contact.html';
  inquiry.setAttribute('aria-label', 'Inquire about ' + repair.name);
  footer.append(price, inquiry);
  card.append(footer);
  return card;
}

async function loadRepairs() {
  const grid = document.querySelector('#service-cards');
  const status = document.querySelector('#repair-status');
  try {
    const { repair_services: repairs } = await loadSite();
    const items = Array.isArray(repairs?.items) ? repairs.items : [];
    const cards = FEATURED_REPAIRS.flatMap(featured => {
      const match = items.find(item => item.name === featured.name);
      return match ? [createRepairCard(match, featured.icon)] : [];
    });
    grid.replaceChildren(...cards);
    status.textContent = cards.length ? '' : 'Repair prices are currently unavailable. Please contact us for details.';
  } catch (error) {
    grid.replaceChildren(...FEATURED_REPAIRS.map(repair => createRepairCard(repair, repair.icon)));
    status.textContent = 'Showing our documented starting prices. Please contact us to confirm current pricing.';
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

function placeholderReview() {
  const card = el('article', 'card review-card review-card-placeholder');
  card.append(el('strong', 'review-card-sample', 'Sample card'), el('p', 'review-card-message', 'Customer feedback will appear here when available.'), el('span', 'review-card-date', 'Awaiting an approved review'));
  return card;
}

function createReviewCard(review) {
  const card = el('figure', 'card review-card');
  const rating = Math.max(0, Math.min(5, Math.round(Number(review.rating) || 0)));
  const stars = el('div', 'review-card-stars', '\u2605'.repeat(rating) + '\u2606'.repeat(5 - rating));
  stars.setAttribute('aria-label', rating + ' out of 5 stars');
  const quote = el('blockquote', 'review-card-message', review.message);
  const caption = el('figcaption', 'review-card-caption');
  caption.append(el('strong', 'review-card-name', review.customer_name));
  const date = new Date(review.created_at);
  if (!Number.isNaN(date.getTime())) caption.append(el('time', 'review-card-date', new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(date)));
  card.append(stars, quote, caption);
  return card;
}

async function loadReviews() {
  const target = document.querySelector('#home-reviews');
  const status = document.querySelector('#home-reviews-status');
  const showSamples = () => {
    target.replaceChildren(...Array.from({ length: 3 }, placeholderReview));
    status.textContent = 'Sample cards shown until customer reviews are available.';
  };
  try {
    const reviews = await apiGet('testimonials.php?limit=3');
    // The sample seeded by the project is not an actual customer review.
    const actual = reviews.filter(review => !(review.customer_name === 'Sample Customer' && review.message.includes('(placeholder')));
    if (!actual.length) { showSamples(); return; }
    target.replaceChildren(...actual.map(createReviewCard));
    status.textContent = '';
  } catch (error) {
    showSamples();
  }
}

async function loadVisitDetails() {
  try {
    const { business } = await loadSite();
    for (const [id, value] of [['visit-address', business.address], ['visit-hours', business.hours], ['visit-phone', business.phone]]) {
      if (value) document.getElementById(id).textContent = value;
    }
    if (business.email) {
      const email = document.getElementById('visit-email');
      email.textContent = business.email;
      email.href = 'mailto:' + business.email;
    }
    if (business.address) {
      const directions = mapLink(business.address);
      document.getElementById('visit-directions').href = directions;
      document.getElementById('visit-map-fallback').href = directions;
      document.getElementById('visit-map').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(business.address) + '&output=embed';
    }
  } catch (error) {
    /* Keep the existing contact details when the API is unavailable. */
  }
}

loadVisitDetails();
loadRepairs();
loadFeatured();
loadReviews();

// Keep the control out of the tab order until the visitor reaches this section.
const aboutSection = document.querySelector('#why-jvtel');
const scrollTopButton = document.querySelector('#scroll-top');
let scrollAnimation = 0;
function updateScrollTopVisibility() {
  const visible = aboutSection.getBoundingClientRect().top <= window.innerHeight * 0.75;
  scrollTopButton.classList.toggle('is-concealed', !visible);
  scrollTopButton.tabIndex = visible ? 0 : -1;
  scrollTopButton.setAttribute('aria-hidden', String(!visible));
  if (!visible && document.activeElement === scrollTopButton) {
    const heading = document.querySelector('#hero-title');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
function cancelScrollTop() {
  if (scrollAnimation) cancelAnimationFrame(scrollAnimation);
  scrollAnimation = 0;
}
window.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
window.addEventListener('resize', updateScrollTopVisibility);
window.addEventListener('wheel', cancelScrollTop, { passive: true });
window.addEventListener('touchstart', cancelScrollTop, { passive: true });
window.addEventListener('pointerdown', cancelScrollTop, { passive: true });
window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) cancelScrollTop();
});
scrollTopButton.addEventListener('click', () => {
  cancelScrollTop();
  const heading = document.querySelector('#hero-title');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, 0);
    return;
  }
  const startY = window.scrollY;
  const duration = Math.min(1200, Math.max(500, startY * 0.45));
  let startTime;
  function step(time) {
    if (startTime === undefined) startTime = time;
    const progress = Math.min((time - startTime) / duration, 1);
    window.scrollTo(0, startY * Math.pow(1 - progress, 3));
    if (progress < 1) scrollAnimation = requestAnimationFrame(step);
    else scrollAnimation = 0;
  }
  scrollAnimation = requestAnimationFrame(step);
});
updateScrollTopVisibility();
