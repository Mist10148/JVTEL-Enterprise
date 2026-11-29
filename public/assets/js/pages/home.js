import { apiGet } from '../api.js';
import { showListSkeleton, clearListSkeleton } from '../loading.js';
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
  showListSkeleton(grid, status, 6, 'Loading repair services');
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
  } finally {
    clearListSkeleton(grid, status);
  }
}

// Hand-picked home page devices; a matching live product supplies price and stock.
const PRODUCT_IMG = 'assets/img/ProductPage_IMG/Product_IMG/';
const FEATURED_PRODUCTS = [
  { name: 'iPhone 13', brand: 'Apple', variant: { storage: '128GB', color: 'White' }, image_url: PRODUCT_IMG + 'Apple-iPhone13-128GB-White.png' },
  { name: 'Galaxy A17 5G', brand: 'Samsung', variant: { storage: '128GB', color: 'Black' }, image_url: PRODUCT_IMG + 'Samsung-GalaxyA17-5G-128GB-Black.png' },
  { name: 'Spark 50 5G', brand: 'TECNO', variant: { storage: '128GB', color: 'Ink Black' }, image_url: PRODUCT_IMG + 'tecno-Spark50-5G-128GB-InkBlack.png' },
  { name: 'Galaxy Tab A11', brand: 'Samsung', variant: { storage: '128GB', color: 'Grey' }, image_url: PRODUCT_IMG + 'Samsung-GalaxyTabA11-128GB-Grey.png' },
];

function sameText(first, second) {
  return String(first ?? '').trim().toLowerCase() === String(second ?? '').trim().toLowerCase();
}

function matchingVariant(product, featured) {
  return sameText(product.name, featured.name) && sameText(product.brand, featured.brand) &&
    Object.entries(featured.variant).every(([key, value]) => sameText(product.variant?.[key], value));
}

async function loadFeatured() {
  const grid = document.querySelector('#featured-products');
  const status = document.querySelector('#featured-status');
  const params = new URLSearchParams({ view: 'featured' });
  FEATURED_PRODUCTS.forEach(({ name }) => params.append('names[]', name));

  showListSkeleton(grid, status, FEATURED_PRODUCTS.length, 'Loading products', true);
  try {
    const live = await apiGet('products.php?' + params);
    const products = [];
    for (const featured of FEATURED_PRODUCTS) {
      const matches = live.filter(product => matchingVariant(product, featured));
      if (matches.length === 1) {
        products.push({ ...matches[0], image_url: matches[0].image_url || featured.image_url });
      }
    }
    // A new shop may have none of the hand-picked devices in its catalog.
    if (!products.length) {
      const catalog = await apiGet('products.php?view=catalog');
      products.push(...catalog.items.slice(0, FEATURED_PRODUCTS.length));
    }
    grid.replaceChildren(...products.map(product => createProductCard(product)));
    status.textContent = products.length ? '' : 'No products are listed yet.';
    revealOnScroll('#featured-products .catalog-card-image');
  } catch {
    grid.replaceChildren();
    status.textContent = 'Featured products could not load. Please try again later.';
  } finally {
    clearListSkeleton(grid, status);
  }
}

async function loadReviews() {
  const target = document.querySelector('#home-reviews');
  const status = document.querySelector('#home-reviews-status');
  showListSkeleton(target, status, 3, 'Loading reviews');
  try {
    const reviews = await getReviews({ featuredOnly: true });
    target.replaceChildren(...reviews.map(createReviewCard));
    status.textContent = reviews.length ? '' : 'No featured reviews yet.';
    revealOnScroll('#home-reviews .review-card-stars');
  } catch {
    target.replaceChildren();
    status.textContent = 'Customer reviews could not load. Please try again later.';
  } finally {
    clearListSkeleton(target, status);
  }
}

// Fade in images already in index.html; loaded cards are set up in their own loaders.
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
