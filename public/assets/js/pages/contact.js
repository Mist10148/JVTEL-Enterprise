import { apiPost } from '../api.js';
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

function fieldError(message) {
  setStatus(status, message, 'error');
  return false;
}

function validate(values) {
  if (!values.name.trim()) return fieldError('Please enter your name.');
  if (!values.email.trim() && !values.phone.trim()) return fieldError('Add an email address or phone number so we can reply.');
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) return fieldError('Please check your email address.');
  if (values.phone.trim() && !/^[0-9+().\-\s]{7,40}$/.test(values.phone.trim())) return fieldError('Please check your phone number.');
  if (!values.message.trim()) return fieldError('Please write your message.');
  return true;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (!validate(values)) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  setStatus(status, 'Sending…');
  try {
    await apiPost('inquiries.php', {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      message: values.message.trim(),
      website: values.website,
    });
    form.reset();
    setStatus(status, 'Thank you! Your message was sent. We will get back to you as soon as we can.', 'success');
  } catch (error) {
    setStatus(status, error.message + ' You can also call or message us directly.', 'error');
  } finally {
    button.disabled = false;
  }
});

fillContactDetails();
