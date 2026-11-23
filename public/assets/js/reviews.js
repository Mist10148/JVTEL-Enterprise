import { apiGet } from './api.js';
import { el } from './pages/common.js';

// Real JVTEL reviews from Facebook and Google, lightly cleaned up for grammar.
// Migration 010 saves the same reviews in the testimonials table, where staff approve them.
// This list adds the source (Facebook/Google) and the featured flag for the home page,
// and is shown on its own only when the database cannot be reached.
export const JVTEL_REVIEWS = [
  { customer_name: 'Nica Ferrer', rating: 5, source: 'Google', created_at: '2026-09-22', featured: true,
    message: 'Highly recommended shop in Marymart Mall! The staff are very friendly and their phones and gadgets are super affordable. I love the freebies that came with my purchase. I will definitely buy here again!' },
  { customer_name: 'Marvin Taton', rating: 5, source: 'Facebook', created_at: '2025-10-01', featured: true,
    message: '100% legit and trusted gadget shop. Thank you so much, JVTEL Enterprise!' },
  { customer_name: 'Vanessa Guilaran', rating: 5, source: 'Facebook', created_at: '2025-11-01', featured: true,
    message: 'Trusted store, highly recommended! Bakal na!' },
  { customer_name: 'Andaluz Erwin', rating: 5, source: 'Facebook', created_at: '2026-10-01',
    message: 'Legit store, masaligan!' },
  { customer_name: 'Demetria Camit', rating: 5, source: 'Facebook', created_at: '2026-10-01',
    message: 'Trusted store! I give it 5 stars.' },
  { customer_name: 'Arban Luna', rating: 5, source: 'Facebook', created_at: '2026-10-01',
    message: 'Trusted store, JVTEL! I give it 5 stars!' },
];

// One star drawn as an SVG icon. "filled" stars are gold, empty ones are outlined.
const STAR_PATH = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
function starIcon(filled) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'review-star' + (filled ? ' is-filled' : ''));
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', STAR_PATH);
  svg.append(path);
  return svg;
}

// Builds one review card: star icons, the review text, then the name, date and source.
export function createReviewCard(review) {
  const card = el('figure', 'card review-card');
  const rating = Math.max(0, Math.min(5, Math.round(Number(review.rating) || 0)));

  const stars = el('div', 'review-card-stars');
  stars.setAttribute('role', 'img');
  stars.setAttribute('aria-label', rating + ' out of 5 stars'); // what screen readers announce
  for (let i = 1; i <= 5; i++) stars.append(starIcon(i <= rating));

  const caption = el('figcaption', 'review-card-caption');
  caption.append(el('strong', 'review-card-name', review.customer_name));
  const details = [];
  const date = new Date(review.created_at);
  if (!Number.isNaN(date.getTime())) details.push(new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' }).format(date));
  if (review.source) details.push('via ' + review.source);
  if (details.length) caption.append(el('span', 'review-card-date', details.join(' · ')));

  card.append(stars, el('blockquote', 'review-card-message', review.message), caption);
  return card;
}

const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

function isOldPlaceholder(review) {
  return review.customer_name === 'Sample Customer' && String(review.message).includes('(placeholder');
}

// Adds the source and featured flag from the list above to a database review.
function addKnownDetails(review) {
  const known = JVTEL_REVIEWS.find(item => sameName(item.customer_name, review.customer_name));
  return known ? { ...review, source: known.source, featured: known.featured } : review;
}

// Approved reviews from the database, so a review staff un-approve disappears from the site.
// The built-in list is used only if the database cannot be reached or has no reviews yet
// (for example before migration 010 is applied).
export async function getReviews({ featuredOnly = false } = {}) {
  let reviews = [];
  try {
    const fromDatabase = await apiGet('testimonials.php');
    reviews = (Array.isArray(fromDatabase) ? fromDatabase : [])
      .filter(review => !isOldPlaceholder(review))
      .map(addKnownDetails);
  } catch (error) {
    reviews = [];
  }
  if (reviews.length === 0) reviews = JVTEL_REVIEWS;

  return featuredOnly ? reviews.filter(review => review.featured) : reviews;
}
