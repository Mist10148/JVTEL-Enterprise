import { loadSite } from '../nav.js';
import { mapLink } from './common.js';

try {
  const { business } = await loadSite();
  document.querySelectorAll('[data-site-field]').forEach((node) => {
    const value = business[node.dataset.siteField];
    if (value) node.textContent = value;
  });
  document.querySelector('#about-map').href = mapLink(business.address);
} catch (error) {
  /* The static address stays in place. */
}
