import { apiDelete, apiGet, apiUpload } from '../api.js';

export function loadKnowledgeDocuments() {
  return apiGet('ai/knowledge.php');
}

export function uploadKnowledgeDocument(file, audience, allowedRoles) {
  const formData = new FormData();
  formData.append('document', file);
  formData.append('audience', audience);
  formData.append('allowed_roles', allowedRoles.join(','));
  return apiUpload('ai/knowledge.php', formData);
}

export function deleteKnowledgeDocument(id) {
  return apiDelete('ai/knowledge.php?id=' + encodeURIComponent(id));
}
