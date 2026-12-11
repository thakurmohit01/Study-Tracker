import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { generateUUID } from '../utils/id';

const STORAGE_KEY = 'studyflow_snapshot_v1';

export const DEFAULT_SUBJECTS = [
  {
    id: generateUUID(),
    name: 'Mathematics',
    color: '#4F46E5',
    dailyGoalMinutes: 60,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Programming',
    color: '#059669',
    dailyGoalMinutes: 90,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Science',
    color: '#D97706',
    dailyGoalMinutes: 45,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Reading & Notes',
    color: '#DB2777',
    dailyGoalMinutes: 30,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function createEmptySnapshot() {
  return {
    subjects: DEFAULT_SUBJECTS,
    sessions: [],
    reminders: [],
    dailyLogs: [],
    planItems: [],
    dailyTargetMinutes: 300,
  };
}

export async function loadLocalSnapshot() {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return createEmptySnapshot();
  }
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createEmptySnapshot();
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return {
      subjects:
        Array.isArray(parsed.subjects) && parsed.subjects.length > 0
          ? parsed.subjects
          : DEFAULT_SUBJECTS,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
      planItems: Array.isArray(parsed.planItems) ? parsed.planItems : [],
      dailyTargetMinutes:
        typeof parsed.dailyTargetMinutes === 'number' ? parsed.dailyTargetMinutes : 300,
    };
  } catch {
    return createEmptySnapshot();
  }
}

export async function saveLocalSnapshot(snapshot) {
  if (Platform.OS === 'web' && typeof window === 'undefined') return;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}
