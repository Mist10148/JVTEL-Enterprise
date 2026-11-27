import { loadSite } from '../nav.js';
import { mapLink } from './common.js';
import { attachPhoneValidation } from '../phone-validation.js';
import { revealOnScroll } from '../reveal.js';

revealOnScroll('.contact-channel .service-card-icon');

const form = document.querySelector('#inquiry-form');
const status = document.querySelector('#inquiry-status');
attachPhoneValidation(form.elements.phone);

async function fillContactDetails() {
  try {
    const { business } = await loadSite();
    const set = (selector, value) => {
      const node = document.querySelector(selector);
      if (node && value) node.textContent = value;
    };
    if (business.phone) {
      const numbers = business.phone.split(/[\/,;\n]+/);
      const links = [];
      for (const number of numbers) {
        const phoneNumber = number.replace(/[^\d+]/g, '');
        if (!/^\+?\d+$/.test(phoneNumber)) continue;
        const link = document.createElement('a');
        link.href = 'tel:' + phoneNumber;
        link.textContent = number.trim();
        links.push(link);
      }
      if (links.length) document.querySelector('#channel-phones').replaceChildren(...links);
    }
    if (business.email) {
      set('#channel-email', business.email);
      document.querySelector('#channel-email-link').href = 'mailto:' + business.email;
    }
    for (const [kind, value, hosts] of [
      ['messenger', business.messenger_url, ['m.me', 'www.messenger.com', 'messenger.com']],
      ['facebook', business.facebook_url, ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com']],
    ]) {
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || !hosts.includes(url.hostname.toLowerCase()) || !url.pathname.replace(/\//g, '')) continue;
        const link = document.querySelector('#channel-' + kind);
        link.href = url.href;
        link.hidden = false;
        document.querySelector('#channel-' + kind + '-unavailable').hidden = true;
      } catch (error) { /* Keep the unavailable state. */ }
    }

    set('#contact-address', business.address);
    set('#contact-hours', business.hours);
    if (business.address) {
      document.querySelector('#contact-map').href = mapLink(business.address);
      document.querySelector('#contact-map-frame').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(business.address) + '&output=embed';
    }

  } catch (error) {
    /* The fallback details in the page stay visible. */
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const fields = new FormData(form);
  const recipient = document.querySelector('#channel-email-link').getAttribute('href').replace(/^mailto:/, '');
  const subject = 'JVTEL inquiry: ' + fields.get('type');
  const body = [
    'Name: ' + fields.get('name'),
    'Email: ' + fields.get('email'),
    'Mobile: ' + (fields.get('phone') || 'Not provided'),
    'Inquiry type: ' + fields.get('type'),
    'Device / model: ' + (fields.get('device') || 'Not provided'),
    '', 'Message:', fields.get('message'),
  ].join('\n');
  window.location.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  status.textContent = 'Your email app should open with your inquiry. Please send it there.';
});

fillContactDetails();
