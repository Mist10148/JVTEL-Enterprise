import { apiGet } from '../api.js';
import { el, formatDate, setStatus } from './common.js';

const list = document.querySelector('#review-list');
const listStatus = document.querySelector('#review-status');

async function loadReviews() {
  setStatus(listStatus, 'Loading reviews…');
  try {
    const reviews = await apiGet('testimonials.php');
    if (reviews.length === 0) {
      list.replaceChildren();
      setStatus(listStatus, 'No reviews yet.');
      return;
    }
    list.replaceChildren(
      ...reviews.map((review) => {
        const card = el('figure', 'card testimonial-card');
        const stars = el('span', 'stars', '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating));
        stars.setAttribute('aria-label', review.rating + ' out of 5 stars');
        const caption = el('figcaption', 'muted');
        caption.append(stars, document.createTextNode(' ' + review.customer_name + ' · ' + formatDate(review.created_at)));
        card.append(el('blockquote', '', '“' + review.message + '”'), caption);
        return card;
      }),
    );
    const average = reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length;
    setStatus(listStatus, reviews.length + (reviews.length === 1 ? ' review' : ' reviews') + ' · average ' + average.toFixed(1) + ' out of 5');
  } catch (error) {
    list.replaceChildren();
    setStatus(listStatus, 'Reviews could not load right now. Please try again later.', 'error');
  }
}


loadReviews();
