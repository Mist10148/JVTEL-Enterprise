import { apiGet } from './api.js';
import { el } from './pages/common.js';

// Migration 010 provides the approved review text. These labels describe its source.
const reviewDetails = [
  { customer_name: 'Nica Ferrer', source: 'Google', featured: true },
  { customer_name: 'Marvin Taton', source: 'Facebook', featured: true },
  { customer_name: 'Vanessa Guilaran', source: 'Facebook', featured: true },
  { customer_name: 'Andaluz Erwin', source: 'Facebook' },
  { customer_name: 'Demetria Camit', source: 'Facebook' },
  { customer_name: 'Arban Luna', source: 'Facebook' },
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
  const known = reviewDetails.find(item => sameName(item.customer_name, review.customer_name));
  return known ? { ...review, source: known.source, featured: known.featured } : review;
}

export async function getReviews({ featuredOnly = false } = {}) {
  const data = await apiGet('testimonials.php');
  const reviews = data.filter(review => !isOldPlaceholder(review)).map(addKnownDetails);
  return featuredOnly ? reviews.filter(review => review.featured) : reviews;
}
