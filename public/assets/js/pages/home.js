import { apiGet } from '../api.js';
import { loadSite } from '../nav.js';
import { el } from './common.js';
import { createProductCard } from '../product-card.js';
import { loadVisitDetails } from '../visit.js';
import { setupScrollTop } from '../scroll-top.js';
import { revealOnScroll } from '../reveal.js';
import { getReviews, createReviewCard } from '../reviews.js';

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
    revealOnScroll('#service-cards .service-card-icon'); // fade in the repair icons
  } catch (error) {
    grid.replaceChildren(...FEATURED_REPAIRS.map(repair => createRepairCard(repair, repair.icon)));
    status.textContent = 'Showing our documented starting prices. Please contact us to confirm current pricing.';
    revealOnScroll('#service-cards .service-card-icon');
  }
}

// Hand-picked devices for the home page, using photos from the products image folder.
// A matching published product (same name and brand) supplies the live price and stock.
const PRODUCT_IMG = 'assets/img/ProductPage_IMG/Product_IMG/';
const FEATURED_PRODUCTS = [
  { name: 'iPhone 13', brand: 'Apple', variant: { storage: '128GB', color: 'White' }, image_url: PRODUCT_IMG + 'Apple-iPhone13-128GB-White.png' },
  { name: 'Galaxy A17 5G', brand: 'Samsung', variant: { storage: '128GB', color: 'Black' }, image_url: PRODUCT_IMG + 'Samsung-GalaxyA17-5G-128GB-Black.png' },
  { name: 'Spark 50 5G', brand: 'TECNO', variant: { storage: '128GB', color: 'Ink Black' }, image_url: PRODUCT_IMG + 'tecno-Spark50-5G-128GB-InkBlack.png' },
  { name: 'Galaxy Tab A11', brand: 'Samsung', variant: { storage: '128GB', color: 'Grey' }, image_url: PRODUCT_IMG + 'Samsung-GalaxyTabA11-128GB-Grey.png' },
];

const sameText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

async function loadFeatured() {
  const grid = document.querySelector('#featured-products');
  const status = document.querySelector('#featured-status');
  let live = [];
  try {
    const products = await apiGet('products.php');
    if (Array.isArray(products)) live = products;
  } catch (error) {
    // Featured cards still show without live data; price falls back to "Price on request".
  }
  const cards = FEATURED_PRODUCTS.map(featured => {
    const match = live.find(product => sameText(product.name, featured.name) && sameText(product.brand, featured.brand));
    const product = match
      ? { ...match, image_url: featured.image_url, variant: { ...featured.variant, ...(match.variant || {}) } }
      : { ...featured, availability: 'in_store' };
    return createProductCard(product);
  });
  grid.replaceChildren(...cards);
  status.textContent = '';
  revealOnScroll('#featured-products .catalog-card-image'); // fade in the product photos
}

// Home page shows only the reviews marked "featured" in reviews.js.
function loadReviews() {
  const target = document.querySelector('#home-reviews');
  const status = document.querySelector('#home-reviews-status');
  getReviews({ featuredOnly: true }).then(reviews => {
    target.replaceChildren(...reviews.map(createReviewCard));
    status.textContent = '';
    revealOnScroll('#home-reviews .review-card-stars'); // fade in the star icons
  });
}


// Scroll fade-in for the images and icons that are already in index.html.
// (Product photos and repair icons load later, so they are set up inside
// loadFeatured() and loadRepairs() once their cards exist.)
revealOnScroll('.home-photo');               // hero store photos
revealOnScroll('.home-visual .feature-card'); // small hero badges with icons
revealOnScroll('.home-about-photo');         // "Why JVTEL" store photo
revealOnScroll('.home-brands-grid li');      // brand logos
revealOnScroll('.home-reviews-heading .feature-card'); // reviews badge icon

loadVisitDetails();
loadRepairs();
loadFeatured();
loadReviews();


setupScrollTop('#why-jvtel', '#hero-title');
