import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getSupabaseClient } from './supabase';

const ENV_API_URL = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const IS_DEV = typeof __DEV__ !== 'undefined' && __DEV__;
const DEFAULT_API_URL = ENV_API_URL || (IS_DEV ? 'http://localhost:4000' : '');

const TOKEN_KEY = 'studyflow_mobile_jwt_v1';
const USER_KEY = 'studyflow_mobile_user_v1';
const API_URL_KEY = 'studyflow_mobile_api_url_v1';

async function safeGet(key, secure = false) {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null;
    return AsyncStorage.getItem(key);
  }
  if (secure) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return AsyncStorage.getItem(key);
    }
  }
  return AsyncStorage.getItem(key);
}

async function safeSet(key, val, secure = false) {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    await AsyncStorage.setItem(key, val);
    return;
  }
  if (secure) {
    try {
      await SecureStore.setItemAsync(key, val);
      return;
    } catch {
      // Fallback if device keystore unavailable
    }
  }
  await AsyncStorage.setItem(key, val);
}

async function safeRemove(key, secure = false) {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    await AsyncStorage.removeItem(key);
    return;
  }
  if (secure) {
    await SecureStore.deleteItemAsync(key).catch(() => {});
  }
  await AsyncStorage.removeItem(key).catch(() => {});
}

export async function getApiUrl() {
  if (ENV_API_URL) return ENV_API_URL;
  const saved = ((await safeGet(API_URL_KEY)) || '').trim().replace(/\/+$/, '');
  if (!IS_DEV && saved.includes('localhost')) {
    return '';
  }
  return saved || DEFAULT_API_URL;
}

export async function saveApiUrl(url) {
  const clean = url.trim().replace(/\/+$/, '') || DEFAULT_API_URL;
  await safeSet(API_URL_KEY, clean);
  return clean;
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
      // Fallback to legacy token
    }
  }
  return safeGet(TOKEN_KEY, true);
}

export async function getSavedAuth() {
  const [token, userRaw] = await Promise.all([safeGet(TOKEN_KEY, true), safeGet(USER_KEY)]);
  let user = null;
  if (userRaw) {
    try {
      user = JSON.parse(userRaw);
    } catch {
      user = null;
    }
  }
  return { token, user };
}

export async function clearSavedAuth() {
  await Promise.all([safeRemove(TOKEN_KEY, true), safeRemove(USER_KEY)]);
}

async function apiRequest(path, init = {}) {
  const baseUrl = await getApiUrl();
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
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function backendLogin(email, password) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  });
  await safeSet(TOKEN_KEY, data.token, true);
  await safeSet(USER_KEY, JSON.stringify(data.user));
  return data;
}

export async function backendRegister(email, password) {
  const data = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  });
  await safeSet(TOKEN_KEY, data.token, true);
  await safeSet(USER_KEY, JSON.stringify(data.user));
  return data;
}

export async function syncSnapshotWithNodeBackend(snapshot) {
  return apiRequest('/api/sync', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
}

export async function deleteBackendItem(resource, id) {
  const baseUrl = await getApiUrl();
  const token = await getActiveAuthToken();
  if (!baseUrl || !token) return;
  await apiRequest(`/api/${resource}/${id}`, { method: 'DELETE' }).catch(() => undefined);
}
