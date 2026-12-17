import axios from 'axios';

export const TOKEN_KEY = 'shelflife_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401 from any protected call, drop the session and tell AuthContext.
// Login/register 401s are just "wrong password" and must not trigger this.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

/** Human-readable message from an axios error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond';
  if (err?.request && !err.response) return 'Cannot reach the server. Is the API running?';
  return fallback;
}

/** { field: message } map from a 400 validation response. */
export function fieldErrors(err) {
  const list = err?.response?.data?.errors || [];
  return Object.fromEntries(list.filter((e) => e.field).map((e) => [e.field, e.message]));
}

/** Unwrap the { success, message, data } envelope. */
const unwrap = (p) => p.then((res) => res.data.data);

export const authApi = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  me: () => unwrap(api.get('/auth/me')),
};

export const householdApi = {
  create: (body) => unwrap(api.post('/households', body)),
  join: (body) => unwrap(api.post('/households/join', body)),
  mine: () => unwrap(api.get('/households/me')),
  leave: () => unwrap(api.post('/households/leave')),
  regenerateCode: () => unwrap(api.post('/households/invite-code')),
};

export const itemApi = {
  list: (params) => unwrap(api.get('/items', { params })),
  expiring: (params) => unwrap(api.get('/items/expiring', { params })),
  lookupBarcode: (code) => unwrap(api.get(`/items/barcode/${encodeURIComponent(code)}`)),
  create: (body) => unwrap(api.post('/items', body)),
  update: (id, body) => unwrap(api.put(`/items/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/items/${id}`)),
  claim: (id) => unwrap(api.patch(`/items/${id}/claim`, {})),
  setShared: (id, shared) => unwrap(api.patch(`/items/${id}/claim`, { shared })),
  release: (id) => unwrap(api.delete(`/items/${id}/claim`)),
  setStatus: (id, status) => unwrap(api.patch(`/items/${id}/status`, { status })),
};

export const recipeApi = {
  suggestions: (params) => unwrap(api.get('/recipes/suggestions', { params })),
};

export const reportApi = {
  waste: (params) => unwrap(api.get('/reports/waste', { params })),
  digest: () => unwrap(api.get('/reports/digest')),
  sendDigest: () => unwrap(api.post('/reports/digest/send')),
};

export const shoppingApi = {
  list: () => unwrap(api.get('/shopping-list')),
  add: (body) => unwrap(api.post('/shopping-list', body)),
  update: (id, body) => unwrap(api.patch(`/shopping-list/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/shopping-list/${id}`)),
  clearChecked: () => unwrap(api.delete('/shopping-list/checked')),
  sync: () => unwrap(api.post('/shopping-list/sync')),
};

export default api;
