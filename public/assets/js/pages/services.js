import { loadSite } from '../nav.js';
import { el } from './common.js';

// Starting prices come from the repair_services setting. The table already in the page
// stays in place if the API is unavailable or the list is empty.
const wholePeso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });

try {
  const { repair_services: repairs } = await loadSite();
  const items = repairs?.items || [];

  if (items.length) {
    document.querySelector('#repair-prices').replaceChildren(
      ...items.map((item) => {
        const row = el('tr');
        row.append(
          el('td', '', item.name),
          el('td', '', item.description),
          el('td', 'price-cell', wholePeso.format(Number(item.starting_price))),
        );
        return row;
      }),
    );
  }

  if (repairs?.note) document.querySelector('#repair-note').textContent = repairs.note;
} catch (error) {
  /* The static price list stays in place. */
}
