import { loadSite } from './nav.js';
import { mapLink } from './pages/common.js';

export async function loadVisitDetails() {
  try {
    const { business } = await loadSite();
    for (const [id, value] of [['visit-address', business.address], ['visit-hours', business.hours], ['visit-phone', business.phone]]) {
      if (value) document.getElementById(id).textContent = value;
    }
    if (business.email) {
      const email = document.getElementById('visit-email');
      email.textContent = business.email;
      email.href = 'mailto:' + business.email;
    }
    if (business.address) {
      const directions = mapLink(business.address);
      document.getElementById('visit-directions').href = directions;
      document.getElementById('visit-map-fallback').href = directions;
      document.getElementById('visit-map').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(business.address) + '&output=embed';
    }
  } catch (error) {
    /* Keep the existing contact details when the API is unavailable. */
  }
}

