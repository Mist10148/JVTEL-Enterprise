import { apiPost } from './api.js';

export function mountPublicChatbot() {
  const launcher = document.createElement('button');
  launcher.className = 'btn btn-primary ai-launcher';
  launcher.type = 'button';
  launcher.textContent = 'Chat with us';
  launcher.setAttribute('aria-expanded', 'false');

  const panel = createPanel('JVTEL assistant', 'Hi! Ask me about our products, prices, store hours or services. If I do not know, I will connect you with the shop.');
  panel.id = 'public-chat-panel';
  launcher.setAttribute('aria-controls', panel.id);
  launcher.addEventListener('click', function () {
    const isOpen = !panel.hidden;
    panel.hidden = isOpen;
    launcher.setAttribute('aria-expanded', String(!isOpen));
    if (!isOpen) {
      panel.querySelector('input').focus();
    }
  });

  panel.querySelector('[data-ai-close]').addEventListener('click', function () {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  });

  panel.querySelector('form').addEventListener('submit', async function (event) {
    event.preventDefault();
    const input = panel.querySelector('input');
    const message = input.value.trim();
    if (!message) {
      return;
    }

    appendMessage(panel, message, true);
    input.value = '';
    input.disabled = true;
    const loading = appendMessage(panel, 'Loading…', false);

    try {
      const result = await apiPost('ai/chatbot.php', { message: message });
      loading.remove();
      appendMessage(panel, result.answer, false, result.sources);
      if (result.handoff) {
        appendHandoff(panel, result.handoff_url);
      }
    } catch (error) {
      loading.textContent = 'I’m unavailable right now. Please use our Contact page or Messenger.';
      appendHandoff(panel, 'contact.html');
    } finally {
      input.disabled = false;
      input.focus();
    }
  });

  document.body.append(panel, launcher);
}

function createPanel(title, greeting) {
  const panel = document.createElement('section');
  panel.className = 'ai-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', title);

  const header = document.createElement('div');
  header.className = 'ai-panel-header';
  const heading = document.createElement('strong');
  heading.textContent = title;
  const close = document.createElement('button');
  close.className = 'btn';
  close.type = 'button';
  close.textContent = 'Close';
  close.dataset.aiClose = 'true';
  header.append(heading, close);

  const messages = document.createElement('div');
  messages.className = 'ai-messages';
  messages.setAttribute('aria-live', 'polite');
  const greetingMessage = document.createElement('p');
  greetingMessage.className = 'ai-message';
  greetingMessage.textContent = greeting;
  messages.append(greetingMessage);

  const form = document.createElement('form');
  form.className = 'ai-panel-form';
  const label = document.createElement('label');
  label.className = 'sr-only';
  label.textContent = 'Your message';
  const input = document.createElement('input');
  input.name = 'message';
  input.maxLength = 1000;
  input.required = true;
  input.placeholder = 'Type your question';
  label.append(input);
  const send = document.createElement('button');
  send.className = 'btn btn-primary';
  send.type = 'submit';
  send.textContent = 'Send';
  form.append(label, send);

  panel.append(header, messages, form);
  return panel;
}

function appendMessage(panel, text, isUser, sources = []) {
  const message = document.createElement('div');
  message.className = 'ai-message' + (isUser ? ' ai-message-user' : '');
  message.textContent = text;
  panel.querySelector('.ai-messages').append(message);

  if (sources.length > 0) {
    const list = document.createElement('ul');
    list.className = 'ai-sources';
    sources.forEach(function (source) {
      const item = document.createElement('li');
      item.textContent = source;
      list.append(item);
    });
    panel.querySelector('.ai-messages').append(list);
  }

  panel.querySelector('.ai-messages').scrollTop = panel.querySelector('.ai-messages').scrollHeight;
  return message;
}

function appendHandoff(panel, url) {
  const link = document.createElement('a');
  link.href = url || 'contact.html';
  link.textContent = 'Contact JVTEL';
  panel.querySelector('.ai-messages').append(link);
}

if (document.body) {
  mountPublicChatbot();
} else {
  document.addEventListener('DOMContentLoaded', mountPublicChatbot);
}
