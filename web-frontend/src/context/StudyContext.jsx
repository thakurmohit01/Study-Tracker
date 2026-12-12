import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  computeElapsedSeconds,
  createIdleTimerState,
  pauseTimerState,
  restoreTimerState,
  resumeTimerState,
  startTimerState,
} from '../../../shared/study/timer.js';
import {
  clearAuthStorage,
  deleteRemoteItem,
  getActiveAuthToken,
  getSavedApiUrl,
  getSavedToken,
  getSavedUser,
  loginAccount,
  registerAccount,
  setSavedApiUrl,
  syncSnapshotWithBackend,
} from '../services/api.js';
import { generateUUID, toLocalDateKey } from '../utils/date.js';
import {
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  resolveSystemMode,
} from '../utils/theme.js';
import { useAuth } from './AuthContext.jsx';

const STORAGE_KEY = 'studyflow_web_snapshot_v1';
const TIMER_STORAGE_KEY = 'studyflow_web_timer_v1';

const DEFAULT_SUBJECTS = [
  {
    id: generateUUID(),
    name: 'Mathematics',
    color: '#81a1c1',
    dailyGoalMinutes: 60,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Programming',
    color: '#a3be8c',
    dailyGoalMinutes: 90,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Science',
    color: '#ebcb8b',
    dailyGoalMinutes: 45,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: generateUUID(),
    name: 'Reading & Notes',
    color: '#b48ead',
    dailyGoalMinutes: 30,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function loadInitialSnapshot() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        subjects: DEFAULT_SUBJECTS,
        sessions: [],
        reminders: [],
        dailyLogs: [],
        planItems: [],
        dailyTargetMinutes: 300,
      };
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
    return {
      subjects: DEFAULT_SUBJECTS,
      sessions: [],
      reminders: [],
      dailyLogs: [],
      planItems: [],
      dailyTargetMinutes: 300,
    };
  }
}

function loadInitialTimer(fallbackSubjectId) {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return createIdleTimerState({ subjectId: fallbackSubjectId });
    return restoreTimerState(JSON.parse(raw), fallbackSubjectId);
  } catch {
    return createIdleTimerState({ subjectId: fallbackSubjectId });
  }
}

const StudyContext = createContext(null);

export function StudyProvider({ children }) {
  const { user: authUser } = useAuth();
  const [snapshot, setSnapshot] = useState(() => loadInitialSnapshot());
  const [timerState, setTimerState] = useState(() =>
    loadInitialTimer(loadInitialSnapshot().subjects[0]?.id ?? null)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    computeElapsedSeconds(loadInitialTimer(loadInitialSnapshot().subjects[0]?.id ?? null))
  );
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

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerState));
    } catch {
      // Storage quota error non-fatal
    }
  }, [timerState]);

  const [apiUrl, setApiUrlState] = useState(() => getSavedApiUrl());
  const [user, setUser] = useState(() => getSavedUser());
  const [syncStatus, setSyncStatus] = useState(() => (getSavedToken() ? 'synced' : 'local'));
  const [syncError, setSyncError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [toast, setToast] = useState(null);
  const firedMinutesRef = useRef(new Set());
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'classic' || saved === 'nord-forest' ? saved : DEFAULT_THEME;
  });

  const [mode, setModeState] = useState(() => {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : DEFAULT_MODE;
  });

  const [systemMode, setSystemMode] = useState(() => resolveSystemMode());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      setSystemMode(e.matches ? 'dark' : 'light');
    };
    setSystemMode(mq.matches ? 'dark' : 'light');
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const resolvedMode = mode === 'system' ? systemMode : mode;

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem(MODE_STORAGE_KEY, mode);
    const root = document.documentElement;
    root.classList.remove('theme-gruvbox');
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', resolvedMode);
  }, [theme, mode, resolvedMode]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === 'classic' ? 'classic' : 'nord-forest');
  }, []);

  const setMode = useCallback((nextMode) => {
    setModeState(nextMode === 'light' || nextMode === 'dark' || nextMode === 'system' ? nextMode : 'system');
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((curr) => {
      const active = curr === 'system' ? resolveSystemMode() : curr;
      return active === 'dark' ? 'light' : 'dark';
    });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((title, body) => {
    setToast({ id: generateUUID(), title, body });
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }, [snapshot]);

  const syncNow = useCallback(
    async (overrideSnapshot) => {
      if (!getSavedApiUrl()) return;
      const token = await getActiveAuthToken();
      if (!token) return;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const merged = await syncSnapshotWithBackend(overrideSnapshot ?? snapshot);
        setSnapshot(merged);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : 'Sync failed');
      }
    },
    [snapshot]
  );

  useEffect(() => {
    if (!authUser?.id && !getSavedToken()) return;
    syncNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id]);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
        2,
        '0'
      )}`;
      const day = now.getDay();
      const dateKey = toLocalDateKey(now);

      for (const rem of snapshot.reminders) {
        if (!rem.enabled || rem.timeHHMM !== hhmm) continue;
        const matches =
          rem.repeatMode === 'daily' ||
          (rem.repeatMode === 'weekdays' && day >= 1 && day <= 5) ||
          (rem.repeatMode === 'custom' && rem.daysOfWeek.includes(day)) ||
          (rem.repeatMode === 'once' && (!rem.scheduledDate || rem.scheduledDate === dateKey));

        if (!matches) continue;
        const key = `${rem.id}_${dateKey}_${hhmm}`;
        if (firedMinutesRef.current.has(key)) continue;
        firedMinutesRef.current.add(key);

        const body = rem.notes.trim() || 'Time to start your planned study session!';
        showToast(`Study Reminder: ${rem.topic}`, body);
        if ('Notification' in window && window.Notification.permission === 'granted') {
          new window.Notification(`Study Reminder: ${rem.topic}`, { body });
        }
      }
    };

    check();
    const timer = setInterval(check, 15000);
    return () => clearInterval(timer);
  }, [snapshot.reminders, showToast]);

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
      const topic = activeTopic.trim() || 'Focus Block';
      showToast('Pomodoro Complete!', `Completed ${pomodoroMinutes}m on ${topic}.`);
      if ('Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification('Pomodoro Complete!', {
          body: `${topic} (${pomodoroMinutes}m) finished!`,
        });
      }
    }
  }, [elapsedSeconds, pomodoroMinutes, timerMode, timerStatus, activeTopic, showToast]);

  const applyUpdate = useCallback((updater) => {
    setSnapshot((prev) => {
      const next = updater(prev);
      if (getSavedApiUrl()) {
        getActiveAuthToken().then((token) => {
          if (!token) return;
          syncSnapshotWithBackend(next)
            .then((merged) => {
              setSnapshot(merged);
              setSyncStatus('synced');
              setLastSyncedAt(new Date().toISOString());
            })
            .catch(() => setSyncStatus('error'));
        });
      }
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
    (notes = '') => {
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
      const subj = snapshot.subjects.find((s) => s.id === activeSubjectId);
      const session = {
        id: generateUUID(),
        subjectId: activeSubjectId,
        topic: activeTopic.trim() || subj?.name || 'General Study',
        mode: timerMode,
        durationSeconds: finalElapsed,
        startedAt: started.toISOString(),
        endedAt: ended.toISOString(),
        dateKey: toLocalDateKey(ended),
        notes: notes.trim(),
        createdAt: ended.toISOString(),
      };
      applyUpdate((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
      resetTimer();
      setTimeout(() => {
        finishingRef.current = false;
      }, 300);
      return session;
    },
    [timerState, sessionStartedAt, snapshot.subjects, activeSubjectId, activeTopic, timerMode, applyUpdate, resetTimer]
  );

  const addSubject = useCallback(
    (name, color, dailyGoalMinutes) => {
      const now = new Date().toISOString();
      const subj = {
        id: generateUUID(),
        name: name.trim(),
        color,
        dailyGoalMinutes,
        createdAt: now,
        updatedAt: now,
      };
      applyUpdate((prev) => ({ ...prev, subjects: [...prev.subjects, subj] }));
      if (!activeSubjectId) setActiveSubjectId(subj.id);
    },
    [applyUpdate, activeSubjectId]
  );

  const deleteSubject = useCallback(
    (id) => {
      applyUpdate((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      deleteRemoteItem('subjects', id);
      if (activeSubjectId === id) setActiveSubjectId(null);
    },
    [applyUpdate, activeSubjectId]
  );

  const setDailyTargetMinutes = useCallback(
    (minutes) => {
      applyUpdate((prev) => ({
        ...prev,
        dailyTargetMinutes: Math.max(15, Math.min(720, minutes)),
      }));
    },
    [applyUpdate]
  );

  const addManualSession = useCallback(
    (input) => {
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
      applyUpdate((prev) => ({ ...prev, sessions: [session, ...prev.sessions] }));
    },
    [applyUpdate]
  );

  const deleteSession = useCallback(
    (id) => {
      applyUpdate((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
      deleteRemoteItem('sessions', id);
    },
    [applyUpdate]
  );

  const addReminder = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const rem = {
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
      applyUpdate((prev) => ({
        ...prev,
        reminders: [...prev.reminders, rem].sort((a, b) => a.timeHHMM.localeCompare(b.timeHHMM)),
      }));
    },
    [applyUpdate]
  );

  const toggleReminder = useCallback(
    (id) => {
      applyUpdate((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, enabled: !r.enabled, updatedAt: new Date().toISOString() } : r
        ),
      }));
    },
    [applyUpdate]
  );

  const deleteReminder = useCallback(
    (id) => {
      applyUpdate((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
      deleteRemoteItem('reminders', id);
    },
    [applyUpdate]
  );

  const saveDailyLog = useCallback(
    (input) => {
      const existing = snapshot.dailyLogs.find((l) => l.dateKey === input.dateKey);
      const log = {
        id: existing?.id ?? generateUUID(),
        dateKey: input.dateKey,
        whatILearned: input.whatILearned.trim(),
        keyTakeaways: input.keyTakeaways.map((t) => t.trim()).filter(Boolean),
        mood: input.mood,
        focusRating: Math.max(1, Math.min(5, input.focusRating)),
        updatedAt: new Date().toISOString(),
      };
      applyUpdate((prev) => ({
        ...prev,
        dailyLogs: [log, ...prev.dailyLogs.filter((l) => l.dateKey !== input.dateKey)].sort((a, b) =>
          b.dateKey.localeCompare(a.dateKey)
        ),
      }));
    },
    [snapshot.dailyLogs, applyUpdate]
  );

  const addPlanItem = useCallback(
    (input) => {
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
      applyUpdate((prev) => ({ ...prev, planItems: [...prev.planItems, item] }));
    },
    [applyUpdate]
  );

  const togglePlanItem = useCallback(
    (id) => {
      applyUpdate((prev) => ({
        ...prev,
        planItems: prev.planItems.map((p) =>
          p.id === id ? { ...p, completed: !p.completed, updatedAt: new Date().toISOString() } : p
        ),
      }));
    },
    [applyUpdate]
  );

  const deletePlanItem = useCallback(
    (id) => {
      applyUpdate((prev) => ({
        ...prev,
        planItems: prev.planItems.filter((p) => p.id !== id),
      }));
      deleteRemoteItem('plan-items', id);
    },
    [applyUpdate]
  );

  const updateApiUrl = useCallback((url) => {
    setSavedApiUrl(url);
    setApiUrlState(getSavedApiUrl());
  }, []);

  const signIn = useCallback(
    async (email, password) => {
      try {
        const res = await loginAccount(email, password);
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
        const res = await registerAccount(email, password);
        setUser(res.user);
        await syncNow(snapshot);
        return { error: null };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Registration failed' };
      }
    },
    [snapshot, syncNow]
  );

  const signOut = useCallback(() => {
    clearAuthStorage();
    setUser(null);
    setSyncStatus('local');
    setLastSyncedAt(null);
  }, []);

  const importSnapshotJson = useCallback(
    (jsonText) => {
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
        if (getSavedToken()) syncNow(next);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
      }
    },
    [snapshot.subjects, snapshot.dailyTargetMinutes, syncNow]
  );

  const value = useMemo(
    () => ({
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
      showToast,
      theme,
      setTheme,
      mode,
      resolvedMode,
      setMode,
      toggleMode,
      toggleTheme: toggleMode,
    }),
    [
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
      showToast,
      theme,
      setTheme,
      mode,
      resolvedMode,
      setMode,
      toggleMode,
    ]
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used inside StudyProvider');
  return ctx;
}
