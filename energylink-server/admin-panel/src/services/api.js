const SERVER_URL = (import.meta.env.VITE_SERVER_URL || window.location.origin);
const API_BASE = SERVER_URL.replace(/\/+$/, '') + '/api';

export function getApiBase() {
  return API_BASE;
}

function authToken() {
  try {
    return sessionStorage.getItem('auth_token') || '';
  } catch {
    return '';
  }
}

function authHeaders(extra = {}) {
  const t = authToken();
  return t ? { ...extra, 'Authorization': `Bearer ${t}` } : extra;
}

async function apiJson(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(opts.headers || {}),
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.detail || `HTTP ${res.status}`);
  return data;
}

async function apiUpload(path, formData, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    body: formData,
    credentials: 'include',
    headers: {
      ...authHeaders(opts.headers || {}),
      // Let browser set Content-Type with boundary for FormData
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.detail || `HTTP ${res.status}`);
  return data;
}

export const api = {
  project: {
    getConfig: (project_id) =>
      apiJson(`/projects/${encodeURIComponent(project_id)}/config`, { method: 'GET' }),
    saveConfig: (project_id, payload) =>
      apiJson(`/projects/${encodeURIComponent(project_id)}/config`, { method: 'POST', body: JSON.stringify(payload) }),
    getTemplates: () =>
      apiJson(`/templates/devices`, { method: 'GET' }),
    getProtocols: () =>
      apiJson(`/templates/protocols`, { method: 'GET' }),
    parseImport: (project_id, formData) =>
      apiUpload(`/projects/${encodeURIComponent(project_id)}/parse_import`, formData),
    getDevicesStatus: (project_id) =>
      apiJson(`/projects/${encodeURIComponent(project_id)}/devices/status`, { method: 'GET' }),
  },
};
