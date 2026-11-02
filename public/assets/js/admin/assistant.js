import { apiPost } from '../api.js';

export function askAssistant(message) {
  return apiPost('ai/assistant.php', { message: message });
}
