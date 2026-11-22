import { showListSkeleton, clearListSkeleton } from '../loading.js';
import { loadSite } from '../nav.js';
import { el, setStatus } from './common.js';
import { setupScrollTop } from '../scroll-top.js';
import { getReviews, createReviewCard } from '../reviews.js';

const list = document.querySelector('#review-list');
const listStatus = document.querySelector('#review-status');

function showPlaceholders(message) {
  list.replaceChildren(...Array.from({ length: 6 }, () => {
    const card = el('article', 'card review-card review-card-placeholder');
    card.append(el('strong', 'review-card-sample', 'Sample card'), el('p', 'review-card-message', 'Customer feedback will appear here when available.'), el('span', 'review-card-date', 'Awaiting an approved review'));
    return card;
  }));
  setStatus(listStatus, message);
}

// Shows the chosen JVTEL reviews (from reviews.js) plus any newer approved ones.
async function loadReviews() {
  showListSkeleton(list, listStatus, 6, 'Loading reviews');
  const reviews = await getReviews();
  clearListSkeleton(list, listStatus);
  if (!reviews.length) { showPlaceholders('No customer reviews are available yet.'); return; }
  list.replaceChildren(...reviews.map(createReviewCard));
  setStatus(listStatus, '');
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
