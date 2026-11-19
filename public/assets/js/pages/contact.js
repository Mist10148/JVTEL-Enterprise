import { loadSite } from '../nav.js';
import { mapLink } from './common.js';

const form = document.querySelector('#inquiry-form');
const status = document.querySelector('#inquiry-status');

async function fillContactDetails() {
  try {
    const { business } = await loadSite();
    const set = (selector, value) => {
      const node = document.querySelector(selector);
      if (node && value) node.textContent = value;
    };
    if (business.phone) {
      const numbers = business.phone.split('/').map(number => number.trim()).filter(Boolean);
      const phone = numbers[numbers.length - 1];
      const phoneNumber = phone.replace(/[^\d+]/g, '');
      if (phoneNumber) {
        set('#channel-phone', phone);
        document.querySelector('#channel-phone-link').href = 'tel:' + phoneNumber;
      }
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
