const TOKEN_KEY = 'medstock_token';
const SESSION_KEY = 'medstock_session';

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) {
    super(message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors || {};
  }
}

export function getStoredSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(SESSION_KEY);
    if (!token || !raw) return { token: null, user: null, pharmacy: null };
    const parsed = JSON.parse(raw);
    return {
      token,
      user: parsed?.user || null,
      pharmacy: parsed?.pharmacy || null,
    };
  } catch {
    return { token: null, user: null, pharmacy: null };
  }
}

export function saveSession({ token, user, pharmacy }) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user, pharmacy }));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

let onUnauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuthRedirect = false } = options;
  const reqHeaders = { ...headers };

  const { token } = getStoredSession();
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && !skipAuthRedirect) {
    clearSession();
    if (onUnauthorizedHandler) {
      onUnauthorizedHandler();
    } else if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
    throw new ApiError(401, 'Session expired. Please log in again.');
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message || response.statusText || 'Request failed',
      data?.fieldErrors || {}
    );
  }

  return data;
}

export const api = {
  login: (payload) =>
    apiRequest('/api/auth/login', { method: 'POST', body: payload, skipAuthRedirect: true }),
  register: (payload) =>
    apiRequest('/api/auth/register', { method: 'POST', body: payload, skipAuthRedirect: true }),
  getDashboard: () => apiRequest('/api/dashboard'),
  listMedicines: (search = '') =>
    apiRequest(`/api/medicines?search=${encodeURIComponent(search)}`),
  createMedicine: (payload) => apiRequest('/api/medicines', { method: 'POST', body: payload }),
  updateMedicine: (id, payload) =>
    apiRequest(`/api/medicines/${id}`, { method: 'PUT', body: payload }),
  deleteMedicine: (id) =>
    apiRequest(`/api/medicines/${id}`, { method: 'DELETE' }),
  getMedicineBatches: (medicineId) => apiRequest(`/api/medicines/${medicineId}/batches`),
  createBatch: (medicineId, payload) =>
    apiRequest(`/api/medicines/${medicineId}/batches`, { method: 'POST', body: payload }),
  updateBatch: (batchId, payload) =>
    apiRequest(`/api/batches/${batchId}`, { method: 'PUT', body: payload }),
  adjustBatchStock: (batchId, action, amount) =>
    apiRequest(`/api/batches/${batchId}/stock`, {
      method: 'PATCH',
      body: { action, amount },
    }),
  getInventoryReport: () => apiRequest('/api/reports/inventory'),
  getExpiryReport: () => apiRequest('/api/reports/expiry'),
  getSettings: () => apiRequest('/api/settings'),
  updateSettings: (nearExpiryDays) =>
    apiRequest('/api/settings', { method: 'PUT', body: { nearExpiryDays } }),
};
