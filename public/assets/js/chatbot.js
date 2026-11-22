import { mountChat } from './chat-widget.js';

mountChat({
  id: 'public-chat-panel',
  title: 'JVTEL assistant',
  subtitle: 'Products, repairs and warranty',
  greeting: 'Hi! Ask me about store hours, repair prices, products or warranty.',
  buttonLabel: 'Ask JVTEL',
  endpoint: 'ai/chatbot.php',
  publicChat: true,
  inline: document.querySelector('#faq-chat'),
  prompts: [
    ['Store hours', 'What are your store hours?'],
    ['Repair prices', 'How much do repairs cost?'],
    ['Warranty', 'What is your warranty policy?'],
  ],
});
