import { apiPost } from './api.js';

const CHAT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3-.6L5 20l1.2-3.7A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 12h.01m3.5 0h.01m3.5 0h.01"/></svg>';

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function chatIcon() {
  const icon = element('span', 'ai-icon');
  icon.innerHTML = CHAT_ICON;
  return icon;
}

function action(text, className) {
  const button = element('button', className, text);
  button.type = 'button';
  return button;
}

export function setChatContact(link, url) {
  link.href = 'contact.html';
  link.textContent = 'Contact JVTEL';
  link.removeAttribute('target');
  link.removeAttribute('rel');
  if (!url) return;

  let address;
  try {
    address = new URL(url);
  } catch {
    return;
  }
  const messengerHosts = ['m.me', 'www.messenger.com', 'messenger.com'];
  if (address.protocol !== 'https:' || address.username || address.password ||
      !messengerHosts.includes(address.hostname) || !address.pathname.slice(1)) return;
  link.href = address.href;
  link.textContent = 'Message JVTEL on Messenger';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

export function mountChat(options) {
  const { id, title, subtitle, greeting, buttonLabel, endpoint, inline, prompts = [], publicChat } = options;
  if (document.getElementById(id)) return;

  const launcher = action(buttonLabel, 'btn btn-primary ai-launcher');
  launcher.prepend(chatIcon());
  launcher.setAttribute('aria-controls', id);

  const panel = element('section', 'ai-panel');
  panel.id = id;
  panel.hidden = !inline;
  panel.setAttribute('aria-labelledby', id + '-title');
  if (inline) panel.classList.add('ai-panel-inline');
  else launcher.setAttribute('aria-expanded', 'false');

  const header = element('header', 'ai-panel-header');
  const titleGroup = element('div', 'ai-title-group');
  const heading = element('h2', 'ai-title', title);
  heading.id = id + '-title';
  titleGroup.append(heading, element('p', 'ai-subtitle', subtitle));
  const close = action('Close', 'btn ai-close');
  close.hidden = Boolean(inline);
  header.append(chatIcon(), titleGroup, close);

  const log = element('div', 'ai-messages');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', title + ' messages');

  const form = element('form', 'ai-panel-form');
  const input = element('input', 'ai-input');
  input.id = id + '-message';
  input.name = 'message';
  input.placeholder = 'Type your question';
  input.required = true;
  input.maxLength = 1000;
  const label = element('label', 'sr-only', 'Your message');
  label.htmlFor = input.id;
  const send = action('Send', 'btn btn-primary');
  send.type = 'submit';

  const shortcuts = element('div', 'ai-prompts');
  prompts.forEach(([text, question]) => {
    const button = action(text, 'btn');
    button.addEventListener('click', () => {
      if (input.readOnly) return;
      input.value = question;
      form.requestSubmit();
    });
    shortcuts.append(button);
  });

  const status = element('p', 'ai-status');
  status.setAttribute('role', 'status');
  form.append(label, input, send);
  panel.append(header, log);
  if (prompts.length) panel.append(shortcuts);
  panel.append(status, form);

  if (publicChat) {
    const footer = element('footer', 'ai-footer');
    const contact = element('a', 'ai-contact');
    setChatContact(contact);
    footer.append(contact);
    panel.append(footer);
  }

  function appendMessage(text, fromUser = false) {
    const bubble = element('div', fromUser ? 'ai-message ai-message-user' : 'ai-message');
    const sender = element('span', 'sr-only', fromUser ? 'You: ' : title + ': ');
    bubble.append(sender, element('div', 'ai-message-text', text));
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
    else launcher.focus();
  }

  launcher.addEventListener('click', () => {
    if (inline) input.focus();
    else setOpen(panel.hidden);
  });
  close.addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', (event) => {
    if (inline || event.key !== 'Escape') return;
    event.preventDefault();
    setOpen(false);
  });
  launcher.addEventListener('keydown', (event) => {
    if (!inline && !panel.hidden && event.key === 'Escape') setOpen(false);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || input.readOnly) return;

    const pendingBubble = appendMessage(question, true);
    input.value = '';
    input.readOnly = true;
    send.disabled = true;
    status.dataset.kind = '';
    status.textContent = 'Waiting for a reply…';

    try {
      const result = await apiPost(endpoint, { message: question });
      const reply = appendMessage(result.answer || 'There is no answer for that question right now.');
      if (Array.isArray(result.sources) && result.sources.length && publicChat) {
        const sources = element('ul', 'ai-sources');
        result.sources.forEach((source) => sources.append(element('li', '', source)));
        reply.append(sources);
      }
      if (publicChat && result.handoff) {
        const contact = element('a', 'ai-handoff');
        setChatContact(contact, result.handoff_url);
        reply.append(contact);
      }
      log.scrollTop = log.scrollHeight;
      status.textContent = '';
    } catch (error) {
      pendingBubble.remove();
      input.value = question;
      status.dataset.kind = 'error';
      status.textContent = error.status === 429
        ? 'Message limit reached. Please try again in a few minutes.'
        : 'Could not send your message. Try again.';
    } finally {
      input.readOnly = false;
      send.disabled = false;
      if (!panel.hidden && (panel.contains(document.activeElement) || document.activeElement === document.body)) {
        input.focus();
      }
    }
  });

  appendMessage(greeting);
  (inline || document.body).append(panel);
  document.body.append(launcher);
}
