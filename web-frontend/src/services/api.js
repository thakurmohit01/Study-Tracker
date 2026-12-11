import { getSupabaseClient } from './supabase.js';

const ENV_API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const DEFAULT_API_URL = ENV_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '');
const TOKEN_KEY = 'studyflow_web_jwt_v1';
const USER_KEY = 'studyflow_web_user_v1';
const API_URL_KEY = 'studyflow_web_api_url_v1';

export function getSavedApiUrl() {
  if (ENV_API_URL) return ENV_API_URL;
  const saved = (localStorage.getItem(API_URL_KEY) || '').trim().replace(/\/+$/, '');
  if (import.meta.env.PROD && saved.includes('localhost')) {
    return '';
  }
  return saved || DEFAULT_API_URL;
}

export function setSavedApiUrl(url) {
  localStorage.setItem(API_URL_KEY, url.trim().replace(/\/+$/, ''));
}

export function getSavedToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export async function getActiveAuthToken() {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        return data.session.access_token;
      }
    } catch {
      // Fall back to legacy token if any
    }
  }
  return getSavedToken();
}

export function getSavedUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, init = {}) {
  const baseUrl = getSavedApiUrl();
  if (!baseUrl) {
    throw new Error('Backend API URL is not configured.');
  }

  const token = await getActiveAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(init.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function loginAccount(email, password) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data;
}

export async function registerAccount(email, password) {
  const data = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data;
}

export async function syncSnapshotWithBackend(snapshot) {
  return request('/api/sync', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
}

export async function deleteRemoteItem(resource, id) {
  const baseUrl = getSavedApiUrl();
  const token = await getActiveAuthToken();
  if (!baseUrl || !token) return;
  await request(`/api/${resource}/${id}`, { method: 'DELETE' }).catch(() => undefined);
}
