import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const supabaseKey = (
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseUrl.includes('your-project-id') &&
  !supabaseUrl.includes('YOUR_PROJECT_ID');

// SecureStore has a ~2048-byte limit per key on Android/iOS; chunk large JWT sessions safely.
const CHUNK_SIZE = 1800;

async function secureSetItem(key, value) {
  const str = String(value ?? '');
  if (str.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(key, str);
    await SecureStore.deleteItemAsync(`${key}_chunks`).catch(() => {});
    return;
  }
  const count = Math.ceil(str.length / CHUNK_SIZE);
  await SecureStore.setItemAsync(`${key}_chunks`, String(count));
  for (let i = 0; i < count; i += 1) {
    await SecureStore.setItemAsync(`${key}_chunk_${i}`, str.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
  }
}

async function secureGetItem(key) {
  const chunkCountRaw = await SecureStore.getItemAsync(`${key}_chunks`);
  if (!chunkCountRaw) {
    return SecureStore.getItemAsync(key);
  }
  const count = Number(chunkCountRaw);
  if (!Number.isFinite(count) || count <= 0) return null;
  let combined = '';
  for (let i = 0; i < count; i += 1) {
    const part = await SecureStore.getItemAsync(`${key}_chunk_${i}`);
    if (part === null) return null;
    combined += part;
  }
  return combined;
}

async function secureRemoveItem(key) {
  const chunkCountRaw = await SecureStore.getItemAsync(`${key}_chunks`).catch(() => null);
  if (chunkCountRaw) {
    const count = Number(chunkCountRaw);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.deleteItemAsync(`${key}_chunk_${i}`).catch(() => {});
    }
    await SecureStore.deleteItemAsync(`${key}_chunks`).catch(() => {});
  }
  await SecureStore.deleteItemAsync(key).catch(() => {});
}

const safeStorage = {
  getItem: async (key) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return null;
      return AsyncStorage.getItem(key);
    }
    try {
      return await secureGetItem(key);
    } catch {
      return AsyncStorage.getItem(key);
    }
  },
  setItem: async (key, value) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      await AsyncStorage.setItem(key, value);
      return;
    }
    try {
      await secureSetItem(key, value);
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },
  removeItem: async (key) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      await AsyncStorage.removeItem(key);
      return;
    }
    try {
      await secureRemoveItem(key);
    } catch {
      await AsyncStorage.removeItem(key);
    }
  },
};

let client = null;

export function getSupabaseClient() {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: safeStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}
