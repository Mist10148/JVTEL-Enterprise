import { requireUser } from '../api.js';
import { askAssistant, getAssistantSettings, updateAssistantSettings } from './assistant.js';

const draftLabels = {
  customer_reply: 'Customer reply',
  quote: 'Quote draft',
  supplier_email: 'Supplier email',
  product_description: 'Product description',
};

const form = document.querySelector('[data-assistant-form]');
const modeSelect = document.querySelector('[data-assistant-mode]');
const draftRow = document.querySelector('[data-draft-row]');
const messageInput = document.querySelector('[data-assistant-message]');
const submitButton = document.querySelector('[data-assistant-submit]');
const status = document.querySelector('[data-assistant-status]');
const result = document.querySelector('[data-assistant-result]');
const copyButton = document.querySelector('[data-assistant-copy]');
const sources = document.querySelector('[data-assistant-sources]');
const settingsPanel = document.querySelector('[data-ai-settings]');
const settingsForm = document.querySelector('[data-ai-settings-form]');

function setStatus(message, isError = false) {
  status.textContent = message;
  status.className = isError ? 'text-danger' : 'text-muted';
}

function setMode() {
  const drafting = modeSelect.value === 'draft';
  draftRow.hidden = !drafting;
  messageInput.placeholder = drafting
    ? 'Describe the draft details. Review the result before using it.'
    : 'Ask about approved company knowledge or live ERP information.';
}

function clearResult() {
  result.textContent = '';
  sources.replaceChildren();
  copyButton.hidden = true;
}

function showSources(sourceNames) {
  sources.replaceChildren();
  if (!sourceNames || sourceNames.length === 0) {
    return;
  }
  const title = document.createElement('strong');
  title.textContent = 'Sources';
  const list = document.createElement('ul');
  sourceNames.forEach(function (source) {
    const item = document.createElement('li');
    item.textContent = source;
    list.append(item);
  });
  sources.append(title, list);
}

async function loadSettings(user) {
  const data = await getAssistantSettings();
  if (!data.configuration.assistant_enabled) {
    setStatus('The owner has disabled the staff assistant.', true);
    messageInput.disabled = true;
    submitButton.disabled = true;
  }
  if (data.can_manage && user.role === 'owner') {
    settingsPanel.hidden = false;
    settingsForm.elements.assistant_enabled.checked = data.configuration.assistant_enabled;
    settingsForm.elements.tone.value = data.configuration.tone;
    settingsForm.elements.language.value = data.configuration.language;
  }
}

form.addEventListener('submit', async function (event) {
  event.preventDefault();
  const message = messageInput.value.trim();
  if (!message) {
    return;
  }

  clearResult();
  submitButton.disabled = true;
  setStatus('Generating a safe response…');
  try {
    const mode = modeSelect.value;
    const draftType = mode === 'draft' ? form.elements.draft_type.value : null;
    const data = await askAssistant(message, mode, draftType);
    result.textContent = data.answer;
    showSources(data.sources);
    copyButton.hidden = mode !== 'draft';
    setStatus(data.handoff ? 'The assistant returned a fallback response.' : 'Response ready.');
  } catch (error) {
    setStatus(error.message || 'The assistant is unavailable right now.', true);
  } finally {
    submitButton.disabled = false;
  }
});

modeSelect.addEventListener('change', setMode);

copyButton.addEventListener('click', async function () {
  try {
    await navigator.clipboard.writeText(result.textContent);
    setStatus('Draft copied. Review it before using it.');
  } catch (error) {
    setStatus('Copy failed. Select the draft text and copy it manually.', true);
  }
});

settingsForm.addEventListener('submit', async function (event) {
  event.preventDefault();
  const button = settingsForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await updateAssistantSettings({
      assistant_enabled: settingsForm.elements.assistant_enabled.checked,
      tone: settingsForm.elements.tone.value,
      language: settingsForm.elements.language.value,
    });
    setStatus(data.configuration.assistant_enabled ? 'AI settings saved.' : 'AI settings saved; the assistant is now disabled.');
    messageInput.disabled = !data.configuration.assistant_enabled;
    submitButton.disabled = !data.configuration.assistant_enabled;
  } catch (error) {
    setStatus(error.message || 'Could not save AI settings.', true);
  } finally {
    button.disabled = false;
  }
});

(async function initialize() {
  setMode();
  try {
    const user = await requireUser();
    if (user) {
      document.querySelector('[data-assistant-user]').textContent = user.name + ' · ' + user.role;
      await loadSettings(user);
    }
  } catch (error) {
    setStatus('Could not load the staff assistant.', true);
  }
}());
