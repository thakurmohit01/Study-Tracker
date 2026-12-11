/**
 * Shared timestamp-based study timer helpers (zero external dependencies).
 * Elapsed time is always derived from persisted timestamps rather than
 * relying solely on setInterval ticks, so refreshes and app backgrounding
 * remain accurate.
 */

export function createIdleTimerState(defaults = {}) {
  return {
    status: 'idle', // 'idle' | 'running' | 'paused'
    mode: defaults.mode || 'stopwatch',
    pomodoroMinutes: Number(defaults.pomodoroMinutes || 25),
    accumulatedSeconds: 0,
    lastResumedAt: null, // epoch ms when currently running
    sessionStartedAt: null, // ISO string
    subjectId: defaults.subjectId ?? null,
    topic: defaults.topic ?? '',
  };
}

export function startTimerState(prev, nowMs = Date.now()) {
  return {
    ...prev,
    status: 'running',
    accumulatedSeconds: 0,
    lastResumedAt: nowMs,
    sessionStartedAt: new Date(nowMs).toISOString(),
  };
}

export function computeElapsedSeconds(state, nowMs = Date.now()) {
  if (!state || state.status === 'idle') return 0;
  const base = Math.max(0, Number(state.accumulatedSeconds || 0));
  if (state.status === 'running' && typeof state.lastResumedAt === 'number') {
    const delta = Math.max(0, Math.floor((nowMs - state.lastResumedAt) / 1000));
    return Math.min(86400, base + delta);
  }
  return Math.min(86400, base);
}

export function pauseTimerState(prev, nowMs = Date.now()) {
  if (prev.status !== 'running') return prev;
  return {
    ...prev,
    status: 'paused',
    accumulatedSeconds: computeElapsedSeconds(prev, nowMs),
    lastResumedAt: null,
  };
}

export function resumeTimerState(prev, nowMs = Date.now()) {
  if (prev.status !== 'paused') return prev;
  return {
    ...prev,
    status: 'running',
    lastResumedAt: nowMs,
  };
}

export function restoreTimerState(raw, fallbackSubjectId = null) {
  if (!raw || typeof raw !== 'object') {
    return createIdleTimerState({ subjectId: fallbackSubjectId });
  }
  const status = ['idle', 'running', 'paused'].includes(raw.status) ? raw.status : 'idle';
  if (status === 'idle') {
    return createIdleTimerState({
      mode: raw.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch',
      pomodoroMinutes: Number(raw.pomodoroMinutes || 25),
      subjectId: raw.subjectId ?? fallbackSubjectId,
      topic: typeof raw.topic === 'string' ? raw.topic : '',
    });
  }
  return {
    status,
    mode: raw.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch',
    pomodoroMinutes: Math.max(5, Math.min(180, Number(raw.pomodoroMinutes || 25))),
    accumulatedSeconds: Math.max(0, Number(raw.accumulatedSeconds || 0)),
    lastResumedAt: status === 'running' && typeof raw.lastResumedAt === 'number' ? raw.lastResumedAt : null,
    sessionStartedAt: typeof raw.sessionStartedAt === 'string' ? raw.sessionStartedAt : null,
    subjectId: raw.subjectId ?? fallbackSubjectId,
    topic: typeof raw.topic === 'string' ? raw.topic : '',
  };
}
