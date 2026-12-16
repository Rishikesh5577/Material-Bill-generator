let authToken = '';
let unauthorizedHandler = null;
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

try {
  localStorage.removeItem('mb_auth_token');
} catch {
  // Ignore storage access errors
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

export function getStoredToken() {
  return authToken;
}

export function setStoredToken(token) {
  authToken = token || '';
}

export async function apiRequest(path, { method = 'GET', body, skipUnauthorizedHandler = false } = {}) {
  const headers = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(getApiUrl(path), {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    const data = await res.json().catch(() => ({}));
    if (!skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const err = new Error(data.error || 'Authentication required');
    err.status = 401;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function openPdfUrl(apiPath) {
  let url = getApiUrl(apiPath);
  const token = getStoredToken();
  if (token && /^https?:\/\//i.test(API_BASE)) {
    const sep = url.includes('?') ? '&' : '?';
    url = `${url}${sep}token=${encodeURIComponent(token)}`;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
