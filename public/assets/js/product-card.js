import { el, formatPeso } from './pages/common.js';

// Demo prices are shown only when a caller explicitly requests a labeled placeholder.
export function createProductCard(product, demo = false, showPlaceholderPrice = false) {
  const card = el('article', 'catalog-card');
  const imageArea = el('div', 'catalog-card-image');
  const placeholder = () => el('span', 'catalog-card-placeholder', demo ? 'Sample image' : 'Photo unavailable');
  if (product.image_url) {
    const img = el('img');
    img.src = product.image_url;
    img.alt = product.snapshot ? 'Representative image of ' + product.brand + ' ' + product.name + '; color may vary' : product.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => imageArea.replaceChildren(placeholder()), { once: true });
    imageArea.append(img);
  } else imageArea.append(placeholder());
  const badges = el('div', 'catalog-card-badges');
  if (demo) badges.append(el('span', 'catalog-badge catalog-badge-demo', 'Demo'));
  else if (product.snapshot) {
    badges.append(el('span', 'catalog-badge catalog-badge-demo', 'Brand-new'), el('span', 'catalog-badge catalog-badge-stock', 'In stock'));
  } else {
    const condition = product.variant?.condition;
    if (condition === 'New' || condition === 'Pre-owned') badges.append(el('span', 'catalog-badge catalog-badge-demo', condition === 'New' ? 'Brand-new' : 'Pre-owned'));
    const inStock = [true, 1, '1', 't', 'true'].includes(product.in_stock);
    badges.append(el('span', inStock ? 'catalog-badge catalog-badge-stock' : 'catalog-badge catalog-badge-out', inStock ? 'In stock' : 'Out of stock'));
  }
  card.append(imageArea, badges);
  if (product.brand) card.append(el('p', 'catalog-card-brand', product.brand));
  card.append(el('h3', 'catalog-card-name', product.name));
  const details = Object.entries(product.variant || {}).filter(([key]) => key !== 'condition').map(([, value]) => value).filter(value => typeof value === 'string' || typeof value === 'number');
  if (product.snapshot) details.push('Listed quantity: ' + product.quantity);
  if (details.length) card.append(el('p', 'catalog-card-description', details.join(' | ')));
  const footer = el('div', 'catalog-card-footer');
  const price = el('span', 'catalog-card-price', demo ? (showPlaceholderPrice ? '\u20b100,000' : 'Price on request') : formatPeso(product.selling_price));
  if (demo && showPlaceholderPrice) price.setAttribute('aria-label', 'Placeholder price, not a real price');
  footer.append(price);
  const inquiry = el('a', 'btn general-button general-button-outline catalog-card-button', 'Inquire');
  inquiry.href = 'contact.html';
  inquiry.setAttribute('aria-label', demo ? 'Contact JVTEL about products' : 'Inquire about ' + product.name);
  footer.append(inquiry);
  card.append(footer);
  return card;
}

