import { askAssistant } from './assistant.js';

// Future protected admin pages can call mountAssistantWidget() after requireUser().
export function mountAssistantWidget() {
  if (document.querySelector('[data-staff-ai-widget]')) {
    return;
  }

  const root = document.createElement('section');
  root.dataset.staffAiWidget = 'true';
  root.className = 'staff-ai-widget';
  root.innerHTML = [
    '<button class="btn btn-primary ai-launcher" type="button" data-widget-open>AI assistant</button>',
    '<div class="ai-panel" hidden data-widget-panel>',
    '<div class="ai-panel-header"><strong>Staff assistant</strong><button class="btn" type="button" data-widget-close>Close</button></div>',
    '<div class="ai-messages" data-widget-messages aria-live="polite"></div>',
    '<form class="ai-panel-form" data-widget-form><input required maxlength="1000" aria-label="Ask the staff assistant" placeholder="Ask about approved ERP information"><button class="btn btn-primary">Send</button></form>',
    '</div>',
  ].join('');
  document.body.append(root);

  const panel = root.querySelector('[data-widget-panel]');
  const messages = root.querySelector('[data-widget-messages]');
  const append = function (text, user) {
    const message = document.createElement('p');
    message.className = 'ai-message' + (user ? ' ai-message-user' : '');
    message.textContent = text;
    messages.append(message);
    messages.scrollTop = messages.scrollHeight;
  };

  root.querySelector('[data-widget-open]').addEventListener('click', function () {
    panel.hidden = false;
  });
  root.querySelector('[data-widget-close]').addEventListener('click', function () {
    panel.hidden = true;
  });
  root.querySelector('[data-widget-form]').addEventListener('submit', async function (event) {
    event.preventDefault();
    const input = event.currentTarget.querySelector('input');
    const message = input.value.trim();
    if (!message) {
      return;
    }
    append(message, true);
    input.value = '';
    try {
      const data = await askAssistant(message);
      append(data.answer, false);
    } catch (error) {
      append(error.message || 'The assistant is unavailable right now.', false);
    }
  });
}
