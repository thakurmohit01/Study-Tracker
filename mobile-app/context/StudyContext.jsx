import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import {
  computeElapsedSeconds,
  createIdleTimerState,
  pauseTimerState,
  restoreTimerState,
  resumeTimerState,
  startTimerState,
} from '../../shared/study/timer';
import {
  backendLogin,
  backendRegister,
  clearSavedAuth,
  deleteBackendItem,
  getActiveAuthToken,
  getApiUrl,
  getSavedAuth,
  saveApiUrl,
  syncSnapshotWithNodeBackend,
} from '../services/nodeApi';
import {
  cancelReminderNotifications,
  syncAllReminderNotifications,
  triggerWebNotification,
} from '../services/notifications';
import { loadLocalSnapshot, saveLocalSnapshot } from '../services/storage';
import { toLocalDateKey } from '../utils/date';
import { generateUUID } from '../utils/id';
import { useAuth } from './AuthContext';

const TIMER_STORAGE_KEY = 'studyflow_mobile_timer_v1';

const StudyContext = createContext(null);

export function StudyProvider({ children }) {
  const { user: authUser } = useAuth();
  const [isHydrated, setIsHydrated] = useState(false);
  const [snapshot, setSnapshot] = useState({
    subjects: [],
    sessions: [],
    reminders: [],
    dailyLogs: [],
    planItems: [],
    dailyTargetMinutes: 300,
  });

  const [timerState, setTimerState] = useState(() => createIdleTimerState());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const pomodoroAlertedRef = useRef(false);
  const finishingRef = useRef(false);

  const timerMode = timerState.mode;
  const pomodoroMinutes = timerState.pomodoroMinutes;
  const timerStatus = timerState.status;
  const activeSubjectId = timerState.subjectId;
  const activeTopic = timerState.topic;
  const sessionStartedAt = timerState.sessionStartedAt;

  const setTimerMode = useCallback((mode) => {
    setTimerState((prev) => ({ ...prev, mode: mode === 'pomodoro' ? 'pomodoro' : 'stopwatch' }));
  }, []);
  const setPomodoroMinutes = useCallback((mins) => {
    setTimerState((prev) => ({ ...prev, pomodoroMinutes: Math.max(5, Math.min(180, Number(mins) || 25)) }));
  }, []);
  const setActiveSubjectId = useCallback((subjectId) => {
    setTimerState((prev) => ({ ...prev, subjectId }));
  }, []);
  const setActiveTopic = useCallback((topic) => {
    setTimerState((prev) => ({ ...prev, topic }));
  }, []);

  const [apiUrl, setApiUrl] = useState('');
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('local');
  const [syncError, setSyncError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [toast, setToast] = useState(null);
  const firedWebMinutesRef = useRef(new Set());

  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((title, body) => {
    setToast({ id: generateUUID(), title, body });
  }, []);

  const syncNow = useCallback(
    async (overrideSnapshot) => {
      const url = await getApiUrl();
      if (!url) return;
      const token = await getActiveAuthToken();
      if (!token) return;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const merged = await syncSnapshotWithNodeBackend(overrideSnapshot ?? snapshot);
        setSnapshot(merged);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Backend sync failed');
      }
    },
    [snapshot]
  );

  useEffect(() => {
    let mounted = true;
    const readTimer = () =>
      Platform.OS === 'web' && typeof window === 'undefined'
        ? Promise.resolve(null)
        : AsyncStorage.getItem(TIMER_STORAGE_KEY).catch(() => null);

    Promise.all([loadLocalSnapshot(), getApiUrl(), getSavedAuth(), readTimer()]).then(
      ([loaded, url, auth, rawTimer]) => {
        if (!mounted) return;
        setSnapshot(loaded);
        const fallbackSubjectId = loaded.subjects.length > 0 ? loaded.subjects[0].id : null;
        let parsedTimer = null;
        if (rawTimer) {
          try {
            parsedTimer = JSON.parse(rawTimer);
          } catch {
            parsedTimer = null;
          }
        }
        const restored = restoreTimerState(parsedTimer, fallbackSubjectId);
        setTimerState(restored);
        setElapsedSeconds(computeElapsedSeconds(restored));
        setApiUrl(url);
        setUser(auth.user);
        setIsHydrated(true);
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (Platform.OS === 'web' && typeof window === 'undefined') return;
    AsyncStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerState)).catch(() => {});
  }, [timerState, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!authUser?.id && !user) return;
    syncNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHydrated, authUser?.id]);

  useEffect(() => {
    if (!isHydrated) return;
    saveLocalSnapshot(snapshot);
  }, [snapshot, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    syncAllReminderNotifications(snapshot.reminders).catch(() => undefined);
  }, [snapshot.reminders, isHydrated]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !isHydrated) return;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dayOfWeek = now.getDay();
      const dateKey = toLocalDateKey(now);

      for (const rem of snapshot.reminders) {
        if (!rem.enabled || rem.timeHHMM !== hhmm) continue;
        const matches =
          rem.repeatMode === 'daily' ||
          (rem.repeatMode === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) ||
          (rem.repeatMode === 'custom' && rem.daysOfWeek.includes(dayOfWeek)) ||
          (rem.repeatMode === 'once' && (!rem.scheduledDate || rem.scheduledDate === dateKey));

        if (!matches) continue;
        const fireKey = `${rem.id}_${dateKey}_${hhmm}`;
        if (firedWebMinutesRef.current.has(fireKey)) continue;
        firedWebMinutesRef.current.add(fireKey);

        const body = rem.notes.trim() || 'Time to start your scheduled study session.';
        triggerWebNotification(`Study Reminder: ${rem.topic}`, body);
        showToast(`Study Reminder: ${rem.topic}`, body);
      }
    };
    check();
    const interval = setInterval(check, 15000);
    return () => clearInterval(interval);
  }, [snapshot.reminders, isHydrated, showToast]);

  useEffect(() => {
    setElapsedSeconds(computeElapsedSeconds(timerState));
    if (timerState.status !== 'running') return;
    const interval = setInterval(() => {
      setElapsedSeconds(computeElapsedSeconds(timerState));
    }, 500);
    return () => clearInterval(interval);
  }, [timerState]);

  useEffect(() => {
    if (timerMode !== 'pomodoro' || timerStatus !== 'running') return;
    if (elapsedSeconds >= pomodoroMinutes * 60 && !pomodoroAlertedRef.current) {
      pomodoroAlertedRef.current = true;
      const topicLabel = activeTopic.trim() || 'Focus Block';
      if (Platform.OS === 'web') {
        triggerWebNotification('Pomodoro Complete!', `${topicLabel} (${pomodoroMinutes}m) finished.`);
      }
      showToast('Pomodoro Complete!', `Completed ${pomodoroMinutes}m on ${topicLabel}.`);
    }
  }, [elapsedSeconds, pomodoroMinutes, timerMode, timerStatus, activeTopic, showToast]);

  const applyAndSync = useCallback((updater) => {
    setSnapshot((prev) => {
      const next = updater(prev);
      Promise.all([getApiUrl(), getActiveAuthToken()]).then(([url, token]) => {
        if (!url || !token) return;
        syncSnapshotWithNodeBackend(next)
          .then((merged) => {
            setSnapshot(merged);
            setSyncStatus('synced');
            setLastSyncedAt(new Date().toISOString());
          })
          .catch(() => setSyncStatus('error'));
      });
      return next;
    });
  }, []);

  const startTimer = useCallback(() => {
    pomodoroAlertedRef.current = false;
    finishingRef.current = false;
    setTimerState((prev) => startTimerState(prev));
    setElapsedSeconds(0);
  }, []);

  const pauseTimer = useCallback(() => {
    setTimerState((prev) => pauseTimerState(prev));
  }, []);

  const resumeTimer = useCallback(() => {
    setTimerState((prev) => resumeTimerState(prev));
  }, []);

  const resetTimer = useCallback(() => {
    pomodoroAlertedRef.current = false;
    setTimerState((prev) =>
      createIdleTimerState({
        mode: prev.mode,
        pomodoroMinutes: prev.pomodoroMinutes,
        subjectId: prev.subjectId,
        topic: prev.topic,
      })
    );
    setElapsedSeconds(0);
  }, []);

  const finishTimerSession = useCallback(
    async (notes = '') => {
      if (finishingRef.current) return null;
      const finalElapsed = computeElapsedSeconds(timerState);
      if (finalElapsed < 5) {
        resetTimer();
        return null;
      }
      finishingRef.current = true;
      const ended = new Date();
      const started = sessionStartedAt
        ? new Date(sessionStartedAt)
        : new Date(ended.getTime() - finalElapsed * 1000);
      const subject = snapshot.subjects.find((s) => s.id === activeSubjectId);

      const newSession = {
        id: generateUUID(),
        subjectId: activeSubjectId,
        topic: activeTopic.trim() || subject?.name || 'General Study',
        mode: timerMode,
        durationSeconds: finalElapsed,
        startedAt: started.toISOString(),
        endedAt: ended.toISOString(),
        dateKey: toLocalDateKey(ended),
        notes: notes.trim(),
        createdAt: ended.toISOString(),
      };

      applyAndSync((prev) => ({
        ...prev,
        sessions: [newSession, ...prev.sessions],
      }));
      resetTimer();
      setTimeout(() => {
        finishingRef.current = false;
      }, 300);
      return newSession;
    },
    [timerState, sessionStartedAt, snapshot.subjects, activeSubjectId, activeTopic, timerMode, applyAndSync, resetTimer]
  );

  const addSubject = useCallback(
    async (name, color, dailyGoalMinutes) => {
      const now = new Date().toISOString();
      const subject = {
        id: generateUUID(),
        name: name.trim(),
        color,
        dailyGoalMinutes: Math.max(10, dailyGoalMinutes),
        createdAt: now,
        updatedAt: now,
      };
      applyAndSync((prev) => ({ ...prev, subjects: [...prev.subjects, subject] }));
      if (!activeSubjectId) setActiveSubjectId(subject.id);
    },
    [applyAndSync, activeSubjectId]
  );

  const deleteSubject = useCallback(
    async (id) => {
      applyAndSync((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      deleteBackendItem('subjects', id);
      if (activeSubjectId === id) setActiveSubjectId(null);
    },
    [applyAndSync, activeSubjectId]
  );

  const setDailyTargetMinutes = useCallback(
    (minutes) => {
      applyAndSync((prev) => ({
        ...prev,
        dailyTargetMinutes: Math.max(15, Math.min(720, minutes)),
      }));
    },
    [applyAndSync]
  );

  const addManualSession = useCallback(
    async (input) => {
      const durationSeconds = Math.max(60, Math.round(input.durationMinutes * 60));
      const [y, m, d] = input.dateKey.split('-').map(Number);
      const ended = new Date(y, m - 1, d, 18, 0, 0);
      const started = new Date(ended.getTime() - durationSeconds * 1000);

      const session = {
        id: generateUUID(),
        subjectId: input.subjectId,
        topic: input.topic.trim() || 'Study Session',
        mode: input.mode ?? 'manual',
        durationSeconds,
        startedAt: started.toISOString(),
        endedAt: ended.toISOString(),
        dateKey: input.dateKey,
        notes: input.notes.trim(),
        createdAt: new Date().toISOString(),
      };
      applyAndSync((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
    },
    [applyAndSync]
  );

  const deleteSession = useCallback(
    async (id) => {
      applyAndSync((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
      deleteBackendItem('sessions', id);
    },
    [applyAndSync]
  );

  const addReminder = useCallback(
    async (input) => {
      const now = new Date().toISOString();
      const reminder = {
        id: generateUUID(),
        topic: input.topic.trim(),
        subjectId: input.subjectId,
        timeHHMM: input.timeHHMM,
        repeatMode: input.repeatMode,
        daysOfWeek: input.daysOfWeek,
        scheduledDate: input.scheduledDate,
        enabled: true,
        notes: input.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      applyAndSync((prev) => ({
        ...prev,
        reminders: [...prev.reminders, reminder].sort((a, b) => a.timeHHMM.localeCompare(b.timeHHMM)),
      }));
    },
    [applyAndSync]
  );

  const toggleReminder = useCallback(
    async (id) => {
      applyAndSync((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, enabled: !r.enabled, updatedAt: new Date().toISOString() } : r
        ),
      }));
    },
    [applyAndSync]
  );

  const deleteReminder = useCallback(
    async (id) => {
      applyAndSync((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== id) }));
      cancelReminderNotifications(id).catch(() => undefined);
      deleteBackendItem('reminders', id);
    },
    [applyAndSync]
  );

  const saveDailyLog = useCallback(
    async (input) => {
      const existing = snapshot.dailyLogs.find((l) => l.dateKey === input.dateKey);
      const updated = {
        id: existing?.id ?? generateUUID(),
        dateKey: input.dateKey,
        whatILearned: input.whatILearned.trim(),
        keyTakeaways: input.keyTakeaways.map((t) => t.trim()).filter(Boolean),
        mood: input.mood,
        focusRating: Math.max(1, Math.min(5, input.focusRating)),
        updatedAt: new Date().toISOString(),
      };
      applyAndSync((prev) => ({
        ...prev,
        dailyLogs: [updated, ...prev.dailyLogs.filter((l) => l.dateKey !== input.dateKey)].sort(
          (a, b) => b.dateKey.localeCompare(a.dateKey)
        ),
      }));
    },
    [snapshot.dailyLogs, applyAndSync]
  );

  const addPlanItem = useCallback(
    async (input) => {
      const now = new Date().toISOString();
      const item = {
        id: generateUUID(),
        targetDate: input.targetDate,
        title: input.title.trim(),
        subjectId: input.subjectId,
        plannedMinutes: Math.max(5, input.plannedMinutes),
        completed: false,
        priority: input.priority,
        createdAt: now,
        updatedAt: now,
      };
      applyAndSync((prev) => ({ ...prev, planItems: [...prev.planItems, item] }));
    },
    [applyAndSync]
  );

  const togglePlanItem = useCallback(
    async (id) => {
      applyAndSync((prev) => ({
        ...prev,
        planItems: prev.planItems.map((item) =>
          item.id === id
            ? { ...item, completed: !item.completed, updatedAt: new Date().toISOString() }
            : item
        ),
      }));
    },
    [applyAndSync]
  );

  const deletePlanItem = useCallback(
    async (id) => {
      applyAndSync((prev) => ({
        ...prev,
        planItems: prev.planItems.filter((item) => item.id !== id),
      }));
      deleteBackendItem('plan-items', id);
    },
    [applyAndSync]
  );

  const updateApiUrl = useCallback(async (url) => {
    const clean = await saveApiUrl(url);
    setApiUrl(clean);
  }, []);

  const signIn = useCallback(
    async (email, password) => {
      try {
        const res = await backendLogin(email, password);
        setUser(res.user);
        await syncNow(snapshot);
        return { error: null };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Login failed' };
      }
    },
    [snapshot, syncNow]
  );

  const signUp = useCallback(
    async (email, password) => {
      try {
        const res = await backendRegister(email, password);
        setUser(res.user);
        await syncNow(snapshot);
        return { error: null, message: 'Account created and synced with PostgreSQL backend!' };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Registration failed' };
      }
    },
    [snapshot, syncNow]
  );

  const signOut = useCallback(async () => {
    await clearSavedAuth();
    setUser(null);
    setSyncStatus('local');
    setLastSyncedAt(null);
  }, []);

  const importSnapshotJson = useCallback(
    async (jsonText) => {
      try {
        const parsed = JSON.parse(jsonText);
        const next = {
          subjects:
            Array.isArray(parsed.subjects) && parsed.subjects.length > 0
              ? parsed.subjects
              : snapshot.subjects,
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
          dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
          planItems: Array.isArray(parsed.planItems) ? parsed.planItems : [],
          dailyTargetMinutes:
            typeof parsed.dailyTargetMinutes === 'number'
              ? parsed.dailyTargetMinutes
              : snapshot.dailyTargetMinutes,
        };
        setSnapshot(next);
        await syncNow(next);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
      }
    },
    [snapshot.subjects, snapshot.dailyTargetMinutes, syncNow]
  );

  const value = useMemo(
    () => ({
      isHydrated,
      snapshot,
      timerMode,
      setTimerMode,
      pomodoroMinutes,
      setPomodoroMinutes,
      timerStatus,
      elapsedSeconds,
      activeSubjectId,
      setActiveSubjectId,
      activeTopic,
      setActiveTopic,
      startTimer,
      pauseTimer,
      resumeTimer,
      resetTimer,
      finishTimerSession,
      addSubject,
      deleteSubject,
      setDailyTargetMinutes,
      addManualSession,
      deleteSession,
      addReminder,
      toggleReminder,
      deleteReminder,
      saveDailyLog,
      addPlanItem,
      togglePlanItem,
      deletePlanItem,
      apiUrl,
      updateApiUrl,
      user,
      syncStatus,
      syncError,
      lastSyncedAt,
      signIn,
      signUp,
      signOut,
      syncNow,
      importSnapshotJson,
      toast,
      dismissToast,
    }),
    [
      isHydrated,
      snapshot,
      timerMode,
      pomodoroMinutes,
      timerStatus,
      elapsedSeconds,
      activeSubjectId,
      activeTopic,
      startTimer,
      pauseTimer,
      resumeTimer,
      resetTimer,
      finishTimerSession,
      addSubject,
      deleteSubject,
      setDailyTargetMinutes,
      addManualSession,
      deleteSession,
      addReminder,
      toggleReminder,
      deleteReminder,
      saveDailyLog,
      addPlanItem,
      togglePlanItem,
      deletePlanItem,
      apiUrl,
      updateApiUrl,
      user,
      syncStatus,
      syncError,
      lastSyncedAt,
      signIn,
      signUp,
      signOut,
      syncNow,
      importSnapshotJson,
      toast,
      dismissToast,
    ]
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used inside StudyProvider');
  return ctx;
}
