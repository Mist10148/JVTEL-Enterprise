import { loadSite } from '../nav.js';
import { el } from './common.js';
import { faqFallback } from './faq-fallback.js';

const list = document.querySelector('#faq-list');
const search = document.querySelector('#faq-search');
const status = document.querySelector('#faq-status');
const empty = document.querySelector('#faq-empty');
const filters = document.querySelectorAll('.faq-filter');
const featured = [
  { question: 'What are your store hours?', match: /store hours/i },
  { question: 'Where is JVTEL Enterprise located?', match: /located/i },
  { question: 'Do you sell pre-owned iPhones?', match: /what brands do you sell/i, answer: 'Yes, JVTEL sells pre-owned iPhones, subject to availability. Contact us for current stock.' },
  { question: 'How long is the warranty on gadgets?', match: /phones come with a warranty/i },
  { question: 'How much does a screen replacement cost?', match: /how much do repairs cost/i },
  { question: 'What payment methods do you accept?', match: /payment methods/i },
  { question: 'Can I check if my repair is ready?', match: /status of my repair/i },
];
function featuredFaqs(source) {
  return featured.map(item => {
    const match = source.find(faq => item.match.test(faq.question)) || faqFallback.find(faq => item.match.test(faq.question));
    return match ? { question: item.question, answer: item.answer || match.answer } : null;
  }).filter(Boolean);
}
let faqs = featuredFaqs(faqFallback);
let category = 'all';
let usingFallback = false;

function matchesCategory(question, selected) {
  const rules = { products: /product|sell|brand|accessor|iphone|phone/i, repair: /repair|technician|fix/i, warranty: /warrant|claim/i, payments: /pay|cash|gcash/i, store: /location|located|hours|business|store/i };
  return selected === 'all' || rules[selected].test(question);
}
function render() {
  const term = search.value.trim().toLowerCase();
  const matches = faqs.filter(faq => matchesCategory(faq.question, category) && (faq.question + ' ' + faq.answer).toLowerCase().includes(term));
  list.replaceChildren(...matches.map((faq, index) => {
    const item = el('details');
    if (index === 0) item.open = true;
    item.append(el('summary', '', faq.question), el('p', '', faq.answer));
    return item;
  }));
  empty.hidden = matches.length > 0;
  status.textContent = '';
}
search.addEventListener('input', render);
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.category;
  filters.forEach(filter => { const active = filter === button; filter.classList.toggle('is-active', active); filter.setAttribute('aria-pressed', String(active)); });
  render();
}));

// Reuse the universal chatbot and its existing API behavior as an inline panel.
const panel = document.querySelector('#public-chat-panel');
if (panel) {
  document.querySelector('#faq-chat').append(panel);
  panel.hidden = false;
  panel.querySelector('[data-ai-close]').hidden = true;
  const header = panel.querySelector('.ai-panel-header');
  const headerIcon = el('span', 'faq-chat-header-icon');
  headerIcon.setAttribute('aria-hidden', 'true');
  headerIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.5-.7L4 21l1.4-4A8.5 8.5 0 1 1 21 11.5Z"/></svg>';
  header.prepend(headerIcon);
  panel.querySelector('.ai-panel-header strong').textContent = 'JVTEL Bot';
  const inputLabel = panel.querySelector('.ai-panel-form label');
  const chatInput = inputLabel.querySelector('input');
  chatInput.setAttribute('aria-label', 'Your message');
  inputLabel.replaceChildren(chatInput);
  const send = panel.querySelector('button[type="submit"]');
  send.setAttribute('aria-label', 'Send message');
  send.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 9 15m13-13-7 20-4-9-9-4L22 2Z"/></svg>';
  panel.querySelector('.ai-messages .ai-message').textContent = 'Hi! Ask me about store hours, repair prices or warranty.';
  const subtitle = el('span', 'faq-chat-subtitle', 'Answers from our FAQ, products & warranty policy');
  panel.querySelector('.ai-panel-header strong').append(subtitle);
  const quick = el('div', 'faq-chat-quick');
  [['Store hours', 'What are your store hours?'], ['Repair prices', 'How much do repairs cost?'], ['Warranty', 'What is your warranty policy?']].forEach(([label, message]) => {
    const button = el('button', '', label); button.type = 'button';
    button.addEventListener('click', () => { const form = panel.querySelector('form'); form.elements.message.value = message; form.requestSubmit(); });
    quick.append(button);
  });
  panel.querySelector('.ai-messages').append(quick);
  const handoff = el('div', 'faq-chat-handoff');
  handoff.append(el('span', '', 'Need a person instead?'));
  const contact = el('a', 'btn general-button general-button-outline', 'Chat with us on Messenger');
  contact.href = 'contact.html';
  handoff.append(contact); panel.append(handoff);
  loadSite().then(({ business }) => {
    const url = new URL(business.messenger_url);
    if (url.protocol === 'https:' && ['m.me', 'www.messenger.com', 'messenger.com'].includes(url.hostname.toLowerCase()) && url.pathname.replace(/\//g, '')) { contact.href = url.href; contact.target = '_blank'; contact.rel = 'noopener noreferrer'; }
  }).catch(() => {});
}
render();
try {
  const data = await loadSite();
  if (Array.isArray(data.faqs) && data.faqs.length) faqs = featuredFaqs(data.faqs);
  else usingFallback = true;
} catch (error) { usingFallback = true; }
render();
