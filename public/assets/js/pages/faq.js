import { loadSite } from '../nav.js';
import { el } from './common.js';
import { setChatContact } from '../chat-widget.js';
import { showListSkeleton, clearListSkeleton } from '../loading.js';
import { faqFallback } from './faq-fallback.js';

const list = document.querySelector('#faq-list');
const search = document.querySelector('#faq-search');
const status = document.querySelector('#faq-status');
const empty = document.querySelector('#faq-empty');
const filters = document.querySelectorAll('.faq-filter');
let faqs = [];
let category = 'all';
let loading = true;

function matchesCategory(question, selected) {
  const rules = { products: /product|sell|brand|accessor|iphone|phone/i, repair: /repair|technician|fix/i, warranty: /warrant|claim/i, payments: /pay|cash|gcash/i, store: /location|located|hours|business|store/i };
  return selected === 'all' || rules[selected].test(question);
}
function render() {
  if (loading) return;
  const term = search.value.trim().toLowerCase();
  const matches = faqs.filter(faq => matchesCategory(faq.question, category) && (faq.question + ' ' + faq.answer).toLowerCase().includes(term));
  list.replaceChildren(...matches.map((faq, index) => {
    const item = el('details');
    if (index === 0) item.open = true;
    item.append(el('summary', '', faq.question), el('p', '', faq.answer));
    return item;
  }));
  empty.hidden = matches.length > 0;
  empty.querySelector('h2').textContent = faqs.length ? 'No matching question' : 'No questions available';
  empty.querySelector('p').textContent = faqs.length
    ? 'Try another search or topic, or ask our assistant.'
    : 'Ask our assistant or contact the shop.';
}
search.addEventListener('input', render);
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.category;
  filters.forEach(filter => { const active = filter === button; filter.classList.toggle('is-active', active); filter.setAttribute('aria-pressed', String(active)); });
  render();
}));

async function loadFaqs() {
  showListSkeleton(list, status, 3, 'Loading questions');
  try {
    const data = await loadSite();
    const contact = document.querySelector('#faq-chat .ai-contact');
    if (contact) setChatContact(contact, data.business?.messenger_url);
    faqs = Array.isArray(data.faqs) ? data.faqs : [];
    status.textContent = '';
  } catch (error) {
    faqs = faqFallback;
    status.textContent = 'Showing common questions while the full FAQ is unavailable.';
  }
  loading = false;
  render();
  clearListSkeleton(list, status);
}

loadFaqs();
