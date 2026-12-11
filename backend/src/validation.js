const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isValidDateKey(value) {
  return typeof value === 'string' && DATE_KEY_REGEX.test(value.trim());
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  return !Number.isNaN(Date.parse(value));
}

export function validateSubjectInput(body) {
  if (!body || typeof body !== 'object') return 'Invalid subject payload.';
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 80) return 'Subject name must be 1 to 80 characters.';
  if (body.id !== undefined && !isValidUuid(body.id)) return 'Invalid subject id.';
  const goal = Number(body.dailyGoalMinutes ?? 60);
  if (Number.isNaN(goal) || goal < 5 || goal > 720) {
    return 'Daily goal must be between 5 and 720 minutes.';
  }
  return null;
}

export function validateSessionInput(body) {
  if (!body || typeof body !== 'object') return 'Invalid study session payload.';
  if (body.id !== undefined && !isValidUuid(body.id)) return 'Invalid session id.';
  if (body.subjectId !== undefined && body.subjectId !== null && !isValidUuid(body.subjectId)) {
    return 'Invalid subjectId.';
  }
  const topic = String(body.topic ?? '').trim();
  if (!topic || topic.length > 160) return 'Topic must be 1 to 160 characters.';
  const mode = String(body.mode ?? 'stopwatch');
  if (!['stopwatch', 'pomodoro', 'manual'].includes(mode)) {
    return 'Invalid session mode.';
  }
  const duration = Number(body.durationSeconds);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 86400) {
    return 'Duration must be between 1 and 86400 seconds.';
  }
  if (!isValidIsoTimestamp(body.startedAt) || !isValidIsoTimestamp(body.endedAt)) {
    return 'Valid startedAt and endedAt ISO timestamps are required.';
  }
  if (!isValidDateKey(body.dateKey)) {
    return 'dateKey must be in YYYY-MM-DD format.';
  }
  if (String(body.notes ?? '').length > 2000) {
    return 'Notes cannot exceed 2000 characters.';
  }
  return null;
}

export function validateReminderInput(body) {
  if (!body || typeof body !== 'object') return 'Invalid reminder payload.';
  if (body.id !== undefined && !isValidUuid(body.id)) return 'Invalid reminder id.';
  if (body.subjectId !== undefined && body.subjectId !== null && !isValidUuid(body.subjectId)) {
    return 'Invalid subjectId.';
  }
  const topic = String(body.topic ?? '').trim();
  if (!topic || topic.length > 160) return 'Reminder topic must be 1 to 160 characters.';
  if (!HHMM_REGEX.test(String(body.timeHHMM ?? ''))) {
    return 'timeHHMM must be in HH:MM (24-hour) format.';
  }
  const repeatMode = String(body.repeatMode ?? 'daily');
  if (!['once', 'daily', 'weekdays', 'custom'].includes(repeatMode)) {
    return 'Invalid repeatMode.';
  }
  if (body.scheduledDate && !isValidDateKey(body.scheduledDate)) {
    return 'scheduledDate must be in YYYY-MM-DD format.';
  }
  return null;
}

export function validateDailyLogInput(body) {
  if (!body || typeof body !== 'object') return 'Invalid daily log payload.';
  if (body.id !== undefined && !isValidUuid(body.id)) return 'Invalid daily log id.';
  if (!isValidDateKey(body.dateKey)) return 'dateKey must be in YYYY-MM-DD format.';
  const mood = String(body.mood ?? 'good');
  if (!['focused', 'good', 'tired', 'struggled'].includes(mood)) {
    return 'Invalid mood value.';
  }
  const rating = Number(body.focusRating ?? 4);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return 'focusRating must be between 1 and 5.';
  }
  if (String(body.whatILearned ?? '').length > 5000) {
    return 'whatILearned cannot exceed 5000 characters.';
  }
  return null;
}

export function validatePlanItemInput(body) {
  if (!body || typeof body !== 'object') return 'Invalid plan item payload.';
  if (body.id !== undefined && !isValidUuid(body.id)) return 'Invalid plan item id.';
  if (body.subjectId !== undefined && body.subjectId !== null && !isValidUuid(body.subjectId)) {
    return 'Invalid subjectId.';
  }
  if (!isValidDateKey(body.targetDate)) return 'targetDate must be in YYYY-MM-DD format.';
  const title = String(body.title ?? '').trim();
  if (!title || title.length > 200) return 'Plan title must be 1 to 200 characters.';
  const mins = Number(body.plannedMinutes ?? 30);
  if (!Number.isFinite(mins) || mins < 5 || mins > 720) {
    return 'plannedMinutes must be between 5 and 720.';
  }
  const priority = String(body.priority ?? 'medium');
  if (!['low', 'medium', 'high'].includes(priority)) {
    return 'Invalid priority.';
  }
  return null;
}

export function validateSyncPayload(body) {
  if (!body || typeof body !== 'object') return 'Invalid sync payload.';
  const arrayKeys = ['subjects', 'sessions', 'reminders', 'dailyLogs', 'planItems'];
  for (const key of arrayKeys) {
    if (body[key] !== undefined && !Array.isArray(body[key])) {
      return `${key} must be an array.`;
    }
    if (Array.isArray(body[key]) && body[key].length > 5000) {
      return `${key} exceeds maximum batch size.`;
    }
  }
  return null;
}
