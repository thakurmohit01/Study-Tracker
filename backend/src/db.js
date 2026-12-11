import pg from 'pg';

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL?.trim();

const isCloudPostgres = Boolean(
  databaseUrl &&
    (databaseUrl.includes('sslmode=require') ||
      databaseUrl.includes('neon.tech') ||
      databaseUrl.includes('supabase.') ||
      databaseUrl.includes('pooler.supabase.com') ||
      databaseUrl.includes('render.com'))
);

const useSsl = process.env.PGSSL === 'true' || isCloudPostgres;

const poolOptions = {
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
};

export const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      ...poolOptions,
    })
  : new Pool({
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      database: process.env.PGDATABASE || 'studyflow',
      ...poolOptions,
    });

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  daily_target_minutes INTEGER NOT NULL DEFAULT 180,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366F1',
  daily_goal_minutes INTEGER NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'stopwatch' CHECK (mode IN ('stopwatch', 'pomodoro', 'manual')),
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  date_key TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_reminders (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  time_hhmm TEXT NOT NULL,
  repeat_mode TEXT NOT NULL DEFAULT 'daily' CHECK (repeat_mode IN ('once', 'daily', 'weekdays', 'custom')),
  days_of_week INTEGER[] NOT NULL DEFAULT '{}',
  scheduled_date TEXT,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_logs (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date_key TEXT NOT NULL,
  what_i_learned TEXT NOT NULL DEFAULT '',
  key_takeaways TEXT[] NOT NULL DEFAULT '{}',
  mood TEXT NOT NULL DEFAULT 'good' CHECK (mood IN ('focused', 'good', 'tired', 'struggled')),
  focus_rating INTEGER NOT NULL DEFAULT 4 CHECK (focus_rating BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date_key)
);

CREATE TABLE IF NOT EXISTS plan_items (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_date TEXT NOT NULL,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  planned_minutes INTEGER NOT NULL DEFAULT 30,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_user ON subjects (user_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON study_sessions (user_id, date_key);
CREATE INDEX IF NOT EXISTS idx_sessions_user_started ON study_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_subject ON study_sessions (user_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_enabled ON study_reminders (user_id, enabled, time_hhmm);
CREATE INDEX IF NOT EXISTS idx_plans_user_date ON plan_items (user_id, target_date);
CREATE INDEX IF NOT EXISTS idx_logs_user_date ON daily_logs (user_id, date_key);
`;

async function createTargetDatabaseIfMissing() {
  let targetDb = process.env.PGDATABASE || 'studyflow';
  let adminConfig;

  if (databaseUrl) {
    const parsed = new URL(databaseUrl);
    targetDb = parsed.pathname.replace(/^\//, '') || 'studyflow';
    parsed.pathname = '/postgres';
    adminConfig = {
      connectionString: parsed.toString(),
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    };
  } else {
    adminConfig = {
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || '',
      database: 'postgres',
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    };
  }

  if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Unsafe database name "${targetDb}"`);
  }

  const adminPool = new Pool(adminConfig);
  try {
    const exists = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
    if (exists.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await adminPool.end();
  }
}

export async function initDatabase() {
  try {
    await pool.query(SCHEMA_SQL);
  } catch (err) {
    // Only attempt local CREATE DATABASE when running against local non-cloud Postgres
    if (err && err.code === '3D000' && !isCloudPostgres && process.env.NODE_ENV !== 'production') {
      await createTargetDatabaseIfMissing();
      await pool.query(SCHEMA_SQL);
      return;
    }
    throw err;
  }
}

/**
 * Ensures a Supabase-authenticated user has a matching row in public.users
 * so foreign keys on subjects, study_sessions, reminders, logs, and plan_items succeed.
 */
export async function ensureUserRecord(userId, email) {
  const safeEmail = String(email || `${userId}@supabase.local`).trim().toLowerCase();
  await pool.query(
    `
    INSERT INTO users (id, email, password_hash, daily_target_minutes)
    VALUES ($1, $2, $3, 300)
    ON CONFLICT (id) DO NOTHING
    `,
    [userId, safeEmail, 'supabase-auth-managed']
  );
}

export async function closeDatabase() {
  await pool.end();
}

function toIso(val) {
  if (val instanceof Date) return val.toISOString();
  return String(val ?? new Date().toISOString());
}

export async function getUserSnapshot(userId) {
  const [userRes, subjRes, sessRes, remRes, logRes, planRes] = await Promise.all([
    pool.query('SELECT daily_target_minutes FROM users WHERE id = $1', [userId]),
    pool.query('SELECT * FROM subjects WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
    pool.query('SELECT * FROM study_sessions WHERE user_id = $1 ORDER BY started_at DESC', [
      userId,
    ]),
    pool.query('SELECT * FROM study_reminders WHERE user_id = $1 ORDER BY time_hhmm ASC', [
      userId,
    ]),
    pool.query('SELECT * FROM daily_logs WHERE user_id = $1 ORDER BY date_key DESC', [userId]),
    pool.query(
      'SELECT * FROM plan_items WHERE user_id = $1 ORDER BY target_date ASC, created_at ASC',
      [userId]
    ),
  ]);

  return {
    dailyTargetMinutes: Number(userRes.rows[0]?.daily_target_minutes ?? 300),
    subjects: subjRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      color: String(r.color),
      dailyGoalMinutes: Number(r.daily_goal_minutes),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
    sessions: sessRes.rows.map((r) => ({
      id: String(r.id),
      subjectId: r.subject_id ? String(r.subject_id) : null,
      topic: String(r.topic),
      mode: String(r.mode),
      durationSeconds: Number(r.duration_seconds),
      startedAt: toIso(r.started_at),
      endedAt: toIso(r.ended_at),
      dateKey: String(r.date_key),
      notes: String(r.notes ?? ''),
      createdAt: toIso(r.created_at),
    })),
    reminders: remRes.rows.map((r) => ({
      id: String(r.id),
      subjectId: r.subject_id ? String(r.subject_id) : null,
      topic: String(r.topic),
      timeHHMM: String(r.time_hhmm),
      repeatMode: String(r.repeat_mode),
      daysOfWeek: Array.isArray(r.days_of_week) ? r.days_of_week.map(Number) : [],
      scheduledDate: r.scheduled_date ? String(r.scheduled_date) : null,
      enabled: Boolean(r.enabled),
      notes: String(r.notes ?? ''),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
    dailyLogs: logRes.rows.map((r) => ({
      id: String(r.id),
      dateKey: String(r.date_key),
      whatILearned: String(r.what_i_learned ?? ''),
      keyTakeaways: Array.isArray(r.key_takeaways) ? r.key_takeaways.map(String) : [],
      mood: String(r.mood ?? 'good'),
      focusRating: Number(r.focus_rating ?? 4),
      updatedAt: toIso(r.updated_at),
    })),
    planItems: planRes.rows.map((r) => ({
      id: String(r.id),
      targetDate: String(r.target_date),
      subjectId: r.subject_id ? String(r.subject_id) : null,
      title: String(r.title),
      plannedMinutes: Number(r.planned_minutes),
      completed: Boolean(r.completed),
      priority: String(r.priority ?? 'medium'),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    })),
  };
}
