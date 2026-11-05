import { apiGet, apiPost } from '../api.js';
import { el, formatDate, setStatus } from './common.js';

const list = document.querySelector('#review-list');
const listStatus = document.querySelector('#review-status');
const form = document.querySelector('#review-form');
const formStatus = document.querySelector('#review-form-status');

async function loadReviews() {
  setStatus(listStatus, 'Loading reviews…');
  try {
    const reviews = await apiGet('testimonials.php');
    if (reviews.length === 0) {
      list.replaceChildren();
      setStatus(listStatus, 'No reviews yet. Be the first to share your experience!');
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

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (!values.customer_name.trim() || !values.message.trim() || !values.rating) {
    setStatus(formStatus, 'Please add your name, a star rating and your review.', 'error');
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  setStatus(formStatus, 'Sending…');
  try {
    await apiPost('testimonials.php', {
      customer_name: values.customer_name.trim(),
      rating: Number(values.rating),
      message: values.message.trim(),
      website: values.website,
    });
    form.reset();
    setStatus(formStatus, 'Thank you! Your review will appear after our team checks it.', 'success');
  } catch (error) {
    setStatus(formStatus, error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

loadReviews();
