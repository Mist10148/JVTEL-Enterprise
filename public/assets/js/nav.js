// Shared public header, footer, theme toggle and chat button for every public page.
// Add to a page with:  <script type="module" src="assets/js/nav.js"></script>
import { apiGet } from './api.js';
import './chatbot.js';

const LINKS = [
  ['Home', 'index.html'],
  ['About', 'about.html'],
  ['Products', 'products.html'],
  ['Services', 'services.html'],
  ['Warranty', 'warranty.html'],
  ['Testimonials', 'testimonials.html'],
  ['FAQ', 'faq.html'],
  ['Contact', 'contact.html'],
];
const FOOTER_LINKS = [
  ['About us', 'about.html'],
  ['Testimonials', 'testimonials.html'],
  ['Contact us', 'contact.html'],
  ['Staff sign in', 'admin/login.html'],
];

// Fetched once and shared with page scripts (Home, About, Contact, FAQ).
let siteRequest = null;
export function loadSite() {
  siteRequest ||= apiGet('site.php');
  return siteRequest;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function currentPage() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function buildHeader() {
  const header = el('header', 'site-header');
  const inner = el('div', 'container site-header-inner');

  const brand = el('a', 'site-brand');
  brand.href = 'index.html';
  const logo = document.createElement('img');
  logo.src = 'assets/img/JVTEL-LOGO.png';
  logo.alt = '';
  const brandText = el('span', 'site-brand-text');
  brandText.append(el('strong', '', 'JVTEL'), el('span', '', 'ENTERPRISE'));
  brand.append(logo, brandText);

  const menu = el('button', 'btn site-menu-button', 'Menu');
  menu.type = 'button';
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-controls', 'site-nav');

  const nav = el('nav', 'site-nav');
  nav.id = 'site-nav';
  nav.setAttribute('aria-label', 'Main');
  const page = currentPage();
  LINKS.forEach(([label, href]) => {
    const link = el('a', '', label);
    link.href = href;
    if (href === page) link.setAttribute('aria-current', 'page');
    nav.append(link);
  });

  const theme = el('button', 'btn site-theme-button');
  theme.type = 'button';
  theme.dataset.themeToggle = '';
  const dark = document.documentElement.dataset.theme === 'dark';
  theme.setAttribute('aria-pressed', String(dark));
  theme.textContent = dark ? 'Light mode' : 'Dark mode';

  menu.addEventListener('click', () => {
    const open = header.classList.toggle('is-open');
    menu.setAttribute('aria-expanded', String(open));
  });

  const message = el('a', 'btn btn-primary general-button site-message', 'Message Us');
  message.href = 'contact.html';

  inner.append(brand, menu, nav, theme, message);
  header.append(inner);
  return header;
}

function buildFooter() {
  const footer = el('footer', 'site-footer');
  const inner = el('div', 'container site-footer-inner');

  const about = el('section', 'site-footer-col');
  about.append(el('strong', '', 'JVTEL Enterprise'));
  const tagline = el('p', 'text-muted', 'Gadgets, accessories and repair services in Iloilo City.');
  tagline.dataset.site = 'tagline';
  about.append(tagline);

  const visit = el('section', 'site-footer-col');
  visit.append(el('strong', '', 'Visit us'));
  const address = el('p', 'text-muted', 'Marymart Mall, Iloilo City');
  address.dataset.site = 'address';
  const hours = el('p', 'text-muted', '');
  hours.dataset.site = 'hours';
  const phone = el('p', 'text-muted', '');
  phone.dataset.site = 'phone';
  visit.append(address, hours, phone);

  const links = el('nav', 'site-footer-col');
  links.setAttribute('aria-label', 'Footer');
  links.append(el('strong', '', 'More'));
  FOOTER_LINKS.forEach(([label, href]) => {
    const link = el('a', '', label);
    link.href = href;
    links.append(link);
  });

  inner.append(about, visit, links);
  const copy = el('p', 'container site-copy text-muted', '© ' + new Date().getFullYear() + ' JVTEL Enterprise · Powered by MSMease');
  footer.append(inner, copy);
  return footer;
}

// Fill footer details from the database; the static fallback text stays if it fails.
async function fillFooter(footer) {
  try {
    const { business } = await loadSite();
    for (const key of ['tagline', 'address', 'hours', 'phone']) {
      const target = footer.querySelector(`[data-site="${key}"]`);
      if (target && business[key]) target.textContent = business[key];
    }
  } catch (error) {
    /* Keep the fallback text so the page still works offline or without the API. */
  }
}

const skip = el('a', 'skip-link', 'Skip to content');
skip.href = '#main';
const main = document.querySelector('main');
if (main && !main.id) main.id = 'main';

const header = buildHeader();
const footer = buildFooter();
document.body.prepend(skip, header);
document.body.append(footer);
fillFooter(footer);
