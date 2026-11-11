import { loadSite } from '../nav.js';
import { mapLink, setStatus } from './common.js';

const form = document.querySelector('#inquiry-form');
const status = document.querySelector('#inquiry-status');

async function fillContactDetails() {
  try {
    const { business } = await loadSite();
    const set = (selector, value) => {
      const node = document.querySelector(selector);
      if (node && value) node.textContent = value;
    };
    set('#contact-phone', business.phone);
    set('#contact-address', business.address);
    set('#contact-hours', business.hours);
    if (business.email) {
      const email = document.querySelector('#contact-email');
      email.textContent = business.email;
      email.href = 'mailto:' + business.email;
    }
    // Placeholder links in the seed data (e.g. "https://m.me/") are not shown.
    for (const [selector, url] of [['#contact-messenger', business.messenger_url], ['#contact-facebook', business.facebook_url]]) {
      const link = document.querySelector(selector);
      const usable = url && /^https:\/\/[^/]+\/.+/.test(url);
      link.closest('div').hidden = !usable;
      if (usable) link.href = url;
    }
    document.querySelector('#contact-map').href = mapLink(business.address);
  } catch (error) {
    /* The fallback details in the page stay visible. */
  }
}


fillContactDetails();
