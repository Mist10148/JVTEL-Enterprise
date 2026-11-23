// Shared public header, footer, theme toggle and chat button for every public page.
// Add to a page with:  <script type="module" src="assets/js/nav.js"></script>
import { apiGet } from './api.js';
import './chatbot.js';
import { setChatContact } from './chat-widget.js';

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
  const pageName = window.location.pathname.split('/').pop() || 'index.html';
  // Some hosts serve pages without ".html" (for example /products), so add it back
  // before comparing with the menu links.
  return pageName.endsWith('.html') ? pageName : pageName + '.html';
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
  window.paintThemeButton?.(theme);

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

function footerLink(label, href, className = '') {
  const link = el('a', className, label);
  link.href = href;
  return link;
}

function footerBrand() {
  const brand = footerLink('', 'index.html', 'footer-brand');
  const logo = document.createElement('img');
  logo.src = 'assets/img/JVTEL-LOGO_WhiteVariant.png';
  logo.alt = '';
  const name = el('span', 'footer-brand-name');
  name.append(el('strong', '', 'JVTEL'), el('span', '', 'ENTERPRISE'));
  brand.append(logo, name);
  brand.setAttribute('aria-label', 'JVTEL Enterprise home');
  return brand;
}

function footerNav(title, entries) {
  const nav = el('nav', 'site-footer-col');
  nav.setAttribute('aria-label', title);
  nav.append(el('h2', 'site-footer-heading', title));
  entries.forEach(([label, href]) => nav.append(footerLink(label, href)));
  return nav;
}

function buildFooter() {
  const footer = el('footer', 'site-footer');
  const cta = el('section', 'footer-cta');
  cta.setAttribute('aria-labelledby', 'footer-cta-title');
  const ctaInner = el('div', 'container footer-cta-inner');
  const mark = document.createElement('img');
  mark.className = 'footer-cta-logo';
  mark.src = 'assets/img/JVTEL-LOGO_WhiteVariant.png';
  mark.alt = '';
  const isAbout = currentPage() === 'about.html';
  const isProducts = currentPage() === 'products.html';
  const isServices = currentPage() === 'services.html';
  const isWarranty = currentPage() === 'warranty.html';
  const isTestimonials = currentPage() === 'testimonials.html';
  if (isTestimonials) cta.classList.add('footer-cta-testimonials');
  if (isWarranty) cta.classList.add('footer-cta-warranty');
  if (isServices) cta.classList.add('footer-cta-services');
  const title = el('h2', '', isAbout ? 'Come visit us at Marymart Mall' : isProducts ? 'Can\u2019t find the model you want?' : isServices ? 'Got a broken gadget? Let\u2019s fix it.' : isWarranty ? 'Have a warranty concern?' : isTestimonials ? 'Ready to shop or fix your gadget?' : 'Need a gadget or a repair? Talk to us.');
  title.id = 'footer-cta-title';
  const actions = el('div', 'footer-cta-actions');
  const messengerIcon = document.createElement('img');
  messengerIcon.src = 'assets/img/HomePage_IMG/Messenger_Icon.png';
  messengerIcon.alt = '';
  ctaInner.append(mark, title);
  if (isAbout) {
    actions.append(
      footerLink('Browse Products', 'products.html', 'btn general-button footer-messenger'),
      footerLink('View Services', 'services.html', 'btn btn-primary general-button footer-inquiry'),
    );
  } else {
    const description = el('p', '', isProducts ? 'Send us an inquiry. We\u2019ll help you find the right unit or fix.' : isServices ? 'Send us the model and the problem, and we\u2019ll give you an idea of the cost.' : isWarranty ? 'Please inform us as soon as possible.' : isTestimonials ? 'Browse our gadgets or check repair prices.' : 'Message us or contact our team. We will help you find the right unit or fix.');
    const messenger = footerLink('Contact JVTEL', 'contact.html', 'btn general-button footer-messenger');
    messenger.dataset.messengerCta = '';
    actions.append(messenger, footerLink('Send an Inquiry', 'contact.html#inquiry-form', 'btn btn-primary general-button footer-inquiry'));
    ctaInner.append(description);
  }
  ctaInner.append(actions);
  cta.append(ctaInner);

  const inner = el('div', 'container site-footer-inner');
  const about = el('section', 'site-footer-col site-footer-about');
  const tagline = el('p', '', 'Your go-to shop for gadgets, accessories and repair services in Iloilo City.');
  tagline.dataset.site = 'tagline';
  const socials = el('div', 'footer-socials');
  const facebook = footerLink('f', 'contact.html', 'footer-social');
  facebook.dataset.social = 'facebook';
  facebook.setAttribute('aria-label', 'JVTEL on Facebook');
  facebook.hidden = true;
  const socialMessenger = footerLink('', 'contact.html', 'footer-social');
  socialMessenger.dataset.social = 'messenger';
  socialMessenger.setAttribute('aria-label', 'Message JVTEL on Messenger');
  socialMessenger.hidden = true;
  const socialIcon = messengerIcon.cloneNode();
  socialMessenger.append(socialIcon);
  socials.append(facebook, socialMessenger);
  about.append(footerBrand(), tagline, socials);

  const explore = footerNav('Explore', [['Home', 'index.html'], ['About', 'about.html'], ['Products', 'products.html'], ['Services', 'services.html'], ['Contact', 'contact.html']]);
  const help = footerNav('Customer Help', [['Warranty', 'warranty.html'], ['Testimonials', 'testimonials.html'], ['FAQ', 'faq.html'], ['Staff sign in', 'admin/login.html']]);
  const visit = el('section', 'site-footer-col site-footer-visit');
  visit.append(el('h2', 'site-footer-heading', 'Visit Us'));
  const address = el('p', '', '2nd Floor, Marymart Mall, Valeria Street, Iloilo City Proper'); address.dataset.site = 'address';
  const hours = el('p', '', 'Monday - Sunday, 9:00 AM - 6:00 PM'); hours.dataset.site = 'hours';
  const phone = el('p', '', '0916-563-8486 / 0930-849-3100'); phone.dataset.site = 'phone';
  const email = footerLink('jvtelenterprise062426@gmail.com', 'mailto:jvtelenterprise062426@gmail.com'); email.dataset.site = 'email';
  visit.append(address, hours, phone, email);
  inner.append(about, explore, help, visit);
  const copy = el('p', 'container site-copy', '\u00a9 ' + new Date().getFullYear() + ' JVTEL Enterprise. All rights reserved.');
  if (!['faq.html', 'contact.html'].includes(currentPage())) footer.append(cta);
  footer.append(inner, copy);
  return footer;
}

// Only shop-specific HTTPS links are used; generic provider URLs are placeholders.
function usableSocialUrl(value, hosts) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && hosts.includes(url.hostname.toLowerCase()) && url.pathname.replace(/\//g, '').length > 0 ? url.href : '';
  } catch (error) { return ''; }
}

async function fillFooter(footer) {
  try {
    const { business } = await loadSite();
    for (const key of ['tagline', 'address', 'hours', 'phone', 'email']) {
      const target = footer.querySelector(`[data-site="${key}"]`);
      if (target && business[key]) {
        target.textContent = business[key];
        if (key === 'email') target.href = 'mailto:' + business[key];
      }
    }
    const messenger = usableSocialUrl(business.messenger_url, ['m.me', 'www.messenger.com', 'messenger.com']);
    const facebook = usableSocialUrl(business.facebook_url, ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com']);
    for (const [kind, url] of [['messenger', messenger], ['facebook', facebook]]) {
      const link = footer.querySelector(`[data-social="${kind}"]`);
      if (url) { link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.hidden = false; }
    }
    // The chat panel's "Contact JVTEL" link should also open Messenger once it is configured.
    const chatContact = document.querySelector('.ai-panel .ai-contact');
    if (chatContact) setChatContact(chatContact, business.messenger_url);
    if (messenger) {
      const cta = footer.querySelector('[data-messenger-cta]');
      if (cta) {
        cta.href = messenger;
        cta.target = '_blank';
        cta.rel = 'noopener noreferrer';
        cta.textContent = 'Message on Messenger';
        cta.append(footer.querySelector('[data-social="messenger"] img').cloneNode());
      }
    }
  } catch (error) {
    /* Keep the fallback contact details and Contact link. */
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
