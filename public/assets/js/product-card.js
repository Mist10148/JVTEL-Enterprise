import { el, formatPeso } from './pages/common.js';

// Demo prices are shown only when a caller explicitly requests a labeled placeholder.
export function createProductCard(product, demo = false, showPlaceholderPrice = false) {
  const card = el('article', 'catalog-card');
  const imageArea = el('div', 'catalog-card-image');
  const placeholder = () => el('span', 'catalog-card-placeholder', demo ? 'Sample image' : 'Photo unavailable');
  if (product.image_url) {
    const img = el('img');
    img.alt = product.snapshot ? 'Representative photo of ' + product.name : product.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => imageArea.replaceChildren(placeholder()), { once: true });
    img.src = product.image_url;
    imageArea.append(img);
  } else imageArea.append(placeholder());
  const badges = el('div', 'catalog-card-badges');
  if (demo) badges.append(el('span', 'catalog-badge catalog-badge-demo', 'Demo'));
  else if (product.snapshot) badges.append(el('span', 'catalog-badge catalog-badge-demo', 'Inventory snapshot'));
  else {
    const condition = product.variant?.condition;
    if (condition === 'New' || condition === 'Pre-owned') badges.append(el('span', 'catalog-badge catalog-badge-demo', condition === 'New' ? 'Brand-new' : 'Pre-owned'));
    const availability = product.availability || (product.in_stock ? 'in_stock' : 'out_of_stock');
    const labels = {
      in_stock: 'In stock',
      out_of_stock: 'Out of stock',
      in_store: 'Available in store',
      unknown: 'Ask about availability',
    };
    const badgeClass = availability === 'out_of_stock' ? 'catalog-badge-out' : 'catalog-badge-stock';
    // An availability value this page does not know yet falls back to "Ask about availability".
    badges.append(el('span', 'catalog-badge ' + badgeClass, labels[availability] || labels.unknown));
  }
  card.append(imageArea, badges);
  if (product.brand) card.append(el('p', 'catalog-card-brand', product.brand));
  card.append(el('h3', 'catalog-card-name', product.name));
  const details = Object.entries(product.variant || {}).filter(([key]) => key !== 'condition').map(([, value]) => value).filter(value => typeof value === 'string' || typeof value === 'number');
  if (details.length) card.append(el('p', 'catalog-card-description', details.join(' | ')));
  const footer = el('div', 'catalog-card-footer');
  const price = el('span', 'catalog-card-price', demo ? (showPlaceholderPrice ? '\u20b100,000' : 'Price on request') : (product.selling_price == null ? 'Price on request' : formatPeso(product.selling_price)));
  if (demo && showPlaceholderPrice) price.setAttribute('aria-label', 'Placeholder price, not a real price');
  footer.append(price);
  const inquiry = el('a', 'btn general-button general-button-outline catalog-card-button', 'Inquire');
  inquiry.href = 'contact.html';
  inquiry.setAttribute('aria-label', demo ? 'Contact JVTEL about products' : 'Inquire about ' + product.name);
  footer.append(inquiry);
  card.append(footer);
  return card;
}

