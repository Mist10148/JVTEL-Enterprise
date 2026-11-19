import { apiGet } from '../api.js';
import { loadSite } from '../nav.js';
import { el, setStatus } from './common.js';
import { setupScrollTop } from '../scroll-top.js';

const list = document.querySelector('#review-list');
const listStatus = document.querySelector('#review-status');

function createReview(review) {
  const card = el('figure', 'card review-card');
  const rating = Math.max(0, Math.min(5, Math.round(Number(review.rating) || 0)));
  const stars = el('div', 'review-card-stars', '★'.repeat(rating) + '☆'.repeat(5 - rating));
  stars.setAttribute('aria-label', rating + ' out of 5 stars');
  const caption = el('figcaption', 'review-card-caption');
  caption.append(el('strong', 'review-card-name', review.customer_name));
  const date = new Date(review.created_at);
  if (!Number.isNaN(date.getTime())) caption.append(el('time', 'review-card-date', new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(date)));
  card.append(stars, el('blockquote', 'review-card-message', review.message), caption);
  return card;
}

function showPlaceholders(message) {
  list.replaceChildren(...Array.from({ length: 6 }, () => {
    const card = el('article', 'card review-card review-card-placeholder');
    const stars = el('div', 'review-card-stars', '\u2605'.repeat(5));
    stars.setAttribute('aria-label', 'Example five-star rating');
    card.append(stars, el('strong', 'review-card-sample', 'Sample card'), el('p', 'review-card-message', 'Customer feedback will appear here when available.'), el('span', 'review-card-date', 'Awaiting an approved review'));
    return card;
  }));
  setStatus(listStatus, message);
}

async function loadReviews() {
  setStatus(listStatus, 'Loading reviews…');
  try {
    const reviews = await apiGet('testimonials.php');
    const actual = reviews.filter(review => !(review.customer_name === 'Sample Customer' && review.message.includes('(placeholder')));
    if (!actual.length) { showPlaceholders('No customer reviews are available yet.'); return; }
    list.replaceChildren(...actual.map(createReview));
    setStatus(listStatus, '');
  } catch (error) {
    showPlaceholders('Reviews could not load right now. Please try again later.');
  }
}

async function loadFacebookLink() {
  try {
    const { business } = await loadSite();
    const url = new URL(business.facebook_url);
    if (url.protocol === 'https:' && ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com'].includes(url.hostname.toLowerCase()) && url.pathname.replace(/\//g, '')) {
      document.querySelectorAll('.testimonials-facebook-link').forEach(link => {
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
    }
  } catch (error) { /* Keep the contact page as a fallback. */ }
}

loadReviews();
loadFacebookLink();
setupScrollTop('#reviews', '#testimonials-title');
