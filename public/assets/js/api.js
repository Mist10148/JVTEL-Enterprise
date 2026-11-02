// Small helpers for talking to the PHP API.
// Usage in a page script:
//   import { apiGet, apiPost } from '../api.js';
//   const products = await apiGet('products.php?search=iphone');

// Works with both "php -S" and XAMPP sub-folders because it is relative to this file.
const API_BASE = new URL('../../api/', import.meta.url);

let csrfToken = '';

export function setCsrfToken(token) {
  csrfToken = token;
}

async function request(method, path, body) {
  const options = {
    method: method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
  };

  if (csrfToken) {
    options.headers['X-CSRF-Token'] = csrfToken;
  }

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(new URL(path, API_BASE), options);

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error('The server did not send back JSON');
  }

  if (!result.ok) {
    const apiError = new Error(result.error || 'Request failed');
    apiError.status = response.status;
    throw apiError;
  }

  return result.data;
}

export function apiGet(path) {
  return request('GET', path);
}

export function apiPost(path, body) {
  return request('POST', path, body);
}

export function apiPut(path, body) {
  return request('PUT', path, body);
}

export function apiDelete(path) {
  return request('DELETE', path);
}

export async function apiUpload(path, formData) {
  const headers = {};
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(new URL(path, API_BASE), {
    method: 'POST',
    headers: headers,
    body: formData,
    credentials: 'same-origin',
  });
  const result = await response.json();

  if (!result.ok) {
    const error = new Error(result.error || 'Upload failed');
    error.status = response.status;
    throw error;
  }

  return result.data;
}

// For admin pages: returns the signed-in user or sends them to the login page.
export async function requireUser() {
  try {
    const data = await apiGet('auth/me.php');
    setCsrfToken(data.csrf_token);
    return data.user;
  } catch (error) {
    window.location.href = new URL('../../admin/login.html', import.meta.url);
    return null;
  }
}
