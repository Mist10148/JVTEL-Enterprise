import { showListSkeleton, clearListSkeleton } from '../loading.js';
import { loadSite } from '../nav.js';
import { setStatus } from './common.js';
import { setupScrollTop } from '../scroll-top.js';
import { getReviews, createReviewCard } from '../reviews.js';
import { revealOnScroll } from '../reveal.js';

const list = document.querySelector('#review-list');
const listStatus = document.querySelector('#review-status');

async function loadReviews() {
  showListSkeleton(list, listStatus, 6, 'Loading reviews');
  try {
    const reviews = await getReviews();
    list.replaceChildren(...reviews.map(createReviewCard));
    list.querySelectorAll('.review-card-stars').forEach(stars => revealOnScroll('.review-star', stars));
    setStatus(listStatus, reviews.length ? '' : 'No customer reviews are available yet.');
  } catch {
    list.replaceChildren();
    setStatus(listStatus, 'Customer reviews could not load. Please try again later.');
  } finally {
    clearListSkeleton(list, listStatus);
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

revealOnScroll('.testimonials-highlight-icon');
loadReviews();
loadFacebookLink();
setupScrollTop('#reviews', '#testimonials-title');
