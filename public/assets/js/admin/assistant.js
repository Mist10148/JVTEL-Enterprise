import { apiGet, apiPost, apiPut } from '../api.js';

export function askAssistant(message, mode = 'chat', draftType = null) {
  return apiPost('ai/assistant.php', {
    message: message,
    mode: mode,
    draft_type: draftType,
  });
}

export function getAssistantSettings() {
  return apiGet('ai/settings.php');
}

export function updateAssistantSettings(configuration) {
  return apiPut('ai/settings.php', configuration);
}
