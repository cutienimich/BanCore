/**
 * api.js — thin wrapper around fetch() for all API calls.
 * Handles auth headers, token storage, and error normalization.
 */

const API_BASE = '/api';

const storage = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
  remove: (key) => localStorage.removeItem(key),
};

const auth = {
  getToken:    ()    => storage.get('cdw_token'),
  getUser:     ()    => storage.get('cdw_user'),
  setSession:  (data) => {
    storage.set('cdw_token', data.token);
    storage.set('cdw_user', { customerId: data.customerId });
  },
  clearSession: () => {
    storage.remove('cdw_token');
    storage.remove('cdw_user');
  },
  isLoggedIn: () => !!storage.get('cdw_token'),
  requireLogin: () => {
    if (!storage.get('cdw_token')) {
      window.location.href = '/';
    }
  },
};

const request = async (method, path, body = null) => {
  const token = auth.getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(API_BASE + path, options);
  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data?.error?.message || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
};

const api = {
  auth: {
    login: (username, password) =>
      request('POST', '/auth/login', { username, password }),
    logout: () =>
      request('POST', '/auth/logout'),
  },
  customers: {
    get: (customerId) =>
      request('GET', `/customers/${customerId}`),
  },
  accounts: {
    list: (customerId) =>
      request('GET', `/customers/${customerId}/accounts`),
    get: (customerId, accountNumber) =>
      request('GET', `/customers/${customerId}/accounts/${accountNumber}`),
    transactions: (customerId, accountNumber, params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request('GET', `/customers/${customerId}/accounts/${accountNumber}/transactions${qs ? '?' + qs : ''}`);
    },
  },
};

// ── UI helpers ────────────────────────────────────────────────────────────────

const fmt = {
  currency: (amount, currency = 'PHP') =>
    new Intl.NumberFormat('en-PH', { style: 'currency', currency }).format(amount),

  date: (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
  },

  datetime: (dtStr) => {
    if (!dtStr) return '—';
    return new Date(dtStr).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  initials: (name = '') => name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase(),

  accountNumber: (num) => num ? num.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3') : '—',
};

const toast = (message, type = 'info') => {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `toast ${type === 'error' ? 'error' : ''} show`;
  setTimeout(() => el.classList.remove('show'), 3200);
};

const showLoader = (container, message = 'Loading...') => {
  container.innerHTML = `<div class="loader"><div class="spinner"></div>${message}</div>`;
};

const showError = (container, message) => {
  container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠</div><p>${message}</p></div>`;
};
