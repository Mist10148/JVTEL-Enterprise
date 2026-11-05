import { loadSite } from '../nav.js';
import { el, openChat } from './common.js';

const list = document.querySelector('#faq-list');
const search = document.querySelector('#faq-search');
const status = document.querySelector('#faq-status');
const empty = document.querySelector('#faq-empty');
let faqs = [];

function render() {
  const term = search.value.trim().toLowerCase();
  const matches = faqs.filter((faq) => !term || (faq.question + ' ' + faq.answer).toLowerCase().includes(term));
  list.replaceChildren(
    ...matches.map((faq, index) => {
      const item = el('details');
      if (term && index === 0) item.open = true;
      item.append(el('summary', '', faq.question), el('p', '', faq.answer));
      return item;
    }),
  );
  empty.hidden = matches.length > 0;
  status.textContent = term ? matches.length + (matches.length === 1 ? ' answer found.' : ' answers found.') : '';
}

document.querySelectorAll('[data-open-chat]').forEach((button) => button.addEventListener('click', openChat));
search.addEventListener('input', render);

try {
  faqs = (await loadSite()).faqs;
  if (faqs.length === 0) {
    status.textContent = 'No questions have been published yet. Ask our assistant or contact us.';
  }
  render();
} catch (error) {
  status.textContent = 'The FAQ could not load right now. You can still ask our assistant or contact us.';
  empty.hidden = false;
}
