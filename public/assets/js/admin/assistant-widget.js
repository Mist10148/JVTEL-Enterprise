import { mountChat } from '../chat-widget.js';

export function mountAssistantWidget() {
  mountChat({
    id: 'staff-ai-widget-panel',
    title: 'Staff assistant',
    subtitle: 'Shop information for staff',
    greeting: 'Ask a question about products, stock or today’s sales.',
    buttonLabel: 'Staff assistant',
    endpoint: 'ai/assistant.php',
  });
}
