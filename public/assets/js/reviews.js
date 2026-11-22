import { apiGet } from './api.js';
import { el } from './pages/common.js';

// Real JVTEL Enterprise customer reviews, chosen from Facebook and Google Reviews.
// Grammar and spelling were lightly cleaned up; the meaning is unchanged.
// (Hiligaynon: "masaligan" = trustworthy, "bakal na" = buy now.)
//
// - All reviews here are shown on the Testimonials page, in this order.
// - Reviews marked featured: true are also shown on the home page.
// - created_at is the review month (or about when it was posted, for Google's "x days ago").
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

// Returns the reviews to show: the chosen JVTEL reviews above first, then any newer
// approved reviews that staff added in the admin panel (from the database).
// If the database can't be reached, the chosen reviews are still shown.
export async function getReviews({ featuredOnly = false } = {}) {
  const chosen = featuredOnly ? JVTEL_REVIEWS.filter(review => review.featured) : JVTEL_REVIEWS;
  if (featuredOnly) return chosen;
  let extra = [];
  try {
    const fromDatabase = await apiGet('testimonials.php');
    extra = (Array.isArray(fromDatabase) ? fromDatabase : []).filter(review =>
      !(review.customer_name === 'Sample Customer' && review.message.includes('(placeholder')) && // skip the old sample
      !JVTEL_REVIEWS.some(known => sameName(known.customer_name, review.customer_name)));      // skip duplicates
  } catch (error) {
    // Database unavailable: show only the chosen reviews.
  }
  return [...chosen, ...extra];
}
