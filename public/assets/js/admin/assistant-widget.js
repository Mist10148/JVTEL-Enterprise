import { apiPost } from '../api.js';

// Future protected admin pages can call mountAssistantWidget() after requireUser().
export function mountAssistantWidget() {
  if (document.querySelector('[data-staff-ai-widget]')) {
    return;
  }

  const root = document.createElement('section');
  root.dataset.staffAiWidget = 'true';
  root.className = 'staff-ai-widget';
  root.innerHTML = [
    '<button class="btn btn-primary ai-launcher" type="button" data-widget-open aria-expanded="false">AI assistant</button>',
    '<div class="ai-panel" hidden data-widget-panel>',
    '<div class="ai-panel-header"><strong>Staff assistant</strong><button class="btn" type="button" data-widget-close>Close</button></div>',
    '<div class="ai-messages" data-widget-messages aria-live="polite"></div>',
    '<form class="ai-panel-form" data-widget-form><input required maxlength="1000" aria-label="Ask the staff assistant" placeholder="Ask about products, stock or sales today"><button class="btn btn-primary">Send</button></form>',
    '</div>',
  ].join('');
  document.body.append(root);

  const launcher = root.querySelector('[data-widget-open]');
  const panel = root.querySelector('[data-widget-panel]');
  const close = root.querySelector('[data-widget-close]');
  const form = root.querySelector('[data-widget-form]');
  const messages = root.querySelector('[data-widget-messages]');
  const input = form.querySelector('input');
  const send = form.querySelector('button');
  panel.id = 'staff-ai-widget-panel';
  launcher.setAttribute('aria-controls', panel.id);

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    launcher.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      input.focus();
    } else {
      launcher.focus();
    }
  }

  const append = function (text, user) {
    const message = document.createElement('p');
    message.className = 'ai-message' + (user ? ' ai-message-user' : '');
    message.textContent = text;
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
  };

  launcher.addEventListener('click', function () {
    setOpen(panel.hidden);
  });
  close.addEventListener('click', function () {
    setOpen(false);
  });
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) {
      return;
    }
    append(message, true);
    input.value = '';
    input.disabled = true;
    send.disabled = true;
    try {
      const data = await apiPost('ai/assistant.php', { message: message });
      append(data.answer, false);
    } catch (error) {
      append(error.message || 'The assistant is unavailable right now.', false);
    } finally {
      input.disabled = false;
      send.disabled = false;
      if (!panel.hidden) {
        input.focus();
      }
    }
  });
}
