import { showListSkeleton, clearListSkeleton } from '../loading.js';
import { loadSite } from '../nav.js';
import { revealOnScroll } from '../reveal.js';
import { el } from './common.js';
import { repairFallback } from './repair-fallback.js';

const grid = document.querySelector('#repair-prices');
const search = document.querySelector('#repair-search');
const status = document.querySelector('#repair-status');
const filters = document.querySelectorAll('.repair-filter');
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
let repairs = null;
let usingFallback = false;
let category = 'all';

revealOnScroll('.services-overview .service-card-icon');
revealOnScroll('.repair-step-number');

// The API supplies names and prices, so classify known repairs by name and leave
// any new or unrecognized services visible under All and in search results.
const types = [
  [/screen|lcd/i, 'screen', 'screen'], [/back cover/i, 'screen', 'screen'],
  [/battery/i, 'power', 'battery'], [/charging/i, 'power', 'charging'],
  [/power button/i, 'power', 'power'], [/speaker/i, 'audio', 'speaker'],
  [/microphone/i, 'audio', 'microphone'], [/camera/i, 'audio', 'camera'],
  [/water/i, '', 'water'], [/software/i, '', 'software'],
  [/reformat|reset/i, '', 'reset'], [/button|flex/i, 'screen', 'controls'],
  [/motherboard/i, '', 'chip'], [/data recovery/i, '', 'database'],
];
const icons = {
  screen: '<rect x="8" y="2" width="16" height="28" rx="2"/><path d="M13 5h6M14 27h4"/>',
  battery: '<rect x="3" y="9" width="23" height="14" rx="2"/><path d="M26 13h3v6h-3"/>',
  charging: '<path d="M18 2 7 17h8l-2 13 12-17h-8z"/>',
  power: '<path d="M16 2v14M9 6a12 12 0 1 0 14 0"/>',
  speaker: '<path d="M3 12h6l7-6v20l-7-6H3zM20 11c3 3 3 7 0 10M24 7c5 5 5 13 0 18"/>',
  microphone: '<rect x="12" y="3" width="8" height="17" rx="4"/><path d="M8 16a8 8 0 0 0 16 0M16 24v5m-5 0h10"/>',
  camera: '<path d="M4 10h5l2-3h10l2 3h5a2 2 0 0 1 2 2v13H2V12a2 2 0 0 1 2-2z"/><circle cx="16" cy="17" r="5"/>',
  water: '<path d="M16 2S7 13 7 20a9 9 0 0 0 18 0c0-7-9-18-9-18zM11 20a5 5 0 0 0 5 5"/>',
  software: '<rect x="3" y="5" width="26" height="19" rx="2"/><path d="M1 27h30M13 11l-3 3 3 3m6-6 3 3-3 3m-2-8-2 10"/>',
  reset: '<path d="M27 15a11 11 0 1 1-4-8M22 2v6h6"/>',
  controls: '<path d="M3 8h16m6 0h4M3 16h6m6 0h14M3 24h14m6 0h6"/><circle cx="22" cy="8" r="3"/><circle cx="12" cy="16" r="3"/><circle cx="20" cy="24" r="3"/>',
  chip: '<rect x="7" y="7" width="18" height="18" rx="2"/><rect x="11" y="11" width="10" height="10"/><path d="M11 3v4m5-4v4m5-4v4M11 25v4m5-4v4m5-4v4M3 11h4m-4 5h4m-4 5h4m18-10h4m-4 5h4m-4 5h4"/>',
  database: '<ellipse cx="16" cy="6" rx="10" ry="4"/><path d="M6 6v20c0 2 4 4 10 4s10-2 10-4V6M6 13c0 2 4 4 10 4s10-2 10-4M6 20c0 2 4 4 10 4s10-2 10-4"/>',
};

function createCard(repair) {
  const type = types.find(([pattern]) => pattern.test(repair.name));
  const card = el('article', 'service-card service-card-repair');
  const icon = el('div', 'service-card-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[type?.[2] || 'software'] + '</svg>';
  card.append(icon, el('h3', 'service-card-title', repair.name), el('p', 'service-card-description', repair.description || ''));
  const footer = el('div', 'service-card-footer');
  const price = el('div', 'service-card-pricing');
  price.append(el('span', 'service-card-price-label', 'Starts at'), el('p', 'service-card-price', peso.format(Number(repair.starting_price))));
  const inquiry = el('a', 'service-card-inquire', 'Inquire →');
  inquiry.href = 'contact.html';
  inquiry.setAttribute('aria-label', 'Inquire about ' + repair.name);
  footer.append(price, inquiry);
  card.append(footer);
  return card;
}

function render() {
  if (repairs === null) return;

  const query = search.value.trim().toLocaleLowerCase();
  const matches = repairs.filter(repair => {
    const type = types.find(([pattern]) => pattern.test(repair.name));
    return (category === 'all' || type?.[1] === category) &&
      `${repair.name} ${repair.description || ''}`.toLocaleLowerCase().includes(query);
  });
  grid.replaceChildren(...matches.map(createCard));
  revealOnScroll('.service-card-icon', grid);
  if (!repairs.length) {
    status.textContent = 'Repair prices are currently unavailable. Contact us for a quote.';
  } else if (!matches.length) {
    status.textContent = 'No repairs match your search. Try another search or category.';
  } else {
    status.textContent = usingFallback ? 'Showing documented starting prices. Contact us to confirm your quote.' : '';
  }
}

search.addEventListener('input', render);
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.category;
  filters.forEach(filter => {
    const active = filter === button;
    filter.classList.toggle('is-active', active);
    filter.setAttribute('aria-pressed', String(active));
  });
  render();
}));

// Keep the active photo centered and show its two neighbors on either side.
const archiveSlides = [...document.querySelectorAll('.archive-slide')];
// Keep gallery downloads off the network while the repair price list is loading.
function loadArchivePhotos() {
  for (const image of document.querySelectorAll('.archive-slide img[data-src]')) {
    image.src = image.dataset.src;
    delete image.dataset.src;
  }
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    loadArchivePhotos();
    observer.disconnect();
  }, { rootMargin: '320px' });
  observer.observe(document.querySelector('#archive-stage'));
} else {
  loadArchivePhotos();
}

let archiveIndex = 0;
function showArchive() {
  archiveSlides.forEach((slide, index) => {
    let offset = (index - archiveIndex + archiveSlides.length) % archiveSlides.length;
    if (offset > archiveSlides.length / 2) offset -= archiveSlides.length;
    slide.dataset.position = Math.abs(offset) <= 2 ? String(offset) : 'hidden';
    slide.setAttribute('aria-hidden', String(offset !== 0));
  });
}
document.querySelector('#archive-prev').addEventListener('click', () => {
  archiveIndex = (archiveIndex - 1 + archiveSlides.length) % archiveSlides.length;
  showArchive();
});
document.querySelector('#archive-next').addEventListener('click', () => {
  archiveIndex = (archiveIndex + 1) % archiveSlides.length;
  showArchive();
});
showArchive();
revealOnScroll('.archive-slide img');

showListSkeleton(grid, status, 6, 'Loading repair prices');
try {
  const { repair_services: data } = await loadSite();
  repairs = Array.isArray(data?.items) ? data.items : [];
  if (data?.note) document.querySelector('#repair-note').textContent = data.note;
} catch (error) {
  repairs = repairFallback;
  usingFallback = true;
}
render();
clearListSkeleton(grid, status);
