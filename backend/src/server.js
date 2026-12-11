import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import {
  assertAuthConfig,
  hashPassword,
  requireAuth as defaultRequireAuth,
  signJwt,
  verifyPassword,
} from './auth.js';
import { closeDatabase, getUserSnapshot, initDatabase, pool } from './db.js';
import {
  isValidUuid,
  validateDailyLogInput,
  validatePlanItemInput,
  validateReminderInput,
  validateSessionInput,
  validateSubjectInput,
  validateSyncPayload,
} from './validation.js';

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function buildCorsOptions() {
  const rawOrigin = (process.env.CORS_ORIGIN || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (!rawOrigin || rawOrigin === '*') {
    return {
      origin: isProd ? false : true,
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    };
  }

  const allowed = rawOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow server-to-server / native mobile requests with no Origin header
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (allowed.includes(clean)) return callback(null, true);
      return callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}

async function resolveOwnedSubjectId(dbPool, userId, subjectId) {
  if (!subjectId) return null;
  if (!isValidUuid(subjectId)) return null;
  const res = await dbPool.query(
    'SELECT id FROM subjects WHERE id = $1 AND user_id = $2',
    [subjectId, userId]
  );
  return res.rowCount > 0 ? subjectId : null;
}

export function createApp({
  dbPool = pool,
  snapshotLoader = getUserSnapshot,
  authMiddleware = defaultRequireAuth,
  disableRateLimit = false,
} = {}) {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '2mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
    skip: () => disableRateLimit,
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
    skip: () => disableRateLimit,
  });

  app.use('/api', apiLimiter);

  // Health check
  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      try {
        await dbPool.query('SELECT 1');
        res.json({
          status: 'ok',
          service: 'studyflow-backend',
          database: 'postgresql',
          timestamp: new Date().toISOString(),
        });
      } catch {
        res.status(503).json({
          status: 'error',
          database: 'postgresql',
          error: 'Database unavailable.',
        });
      }
    })
  );

  // Legacy Auth routes (kept for backward compatibility)
  app.post(
    '/api/auth/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Valid email is required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }

      const existing = await dbPool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const userId = randomUUID();
      await dbPool.query(
        'INSERT INTO users (id, email, password_hash, daily_target_minutes) VALUES ($1, $2, $3, $4)',
        [userId, email, hashPassword(password), 300]
      );

      const token = signJwt(userId, email);
      res.status(201).json({
        token,
        user: { id: userId, email },
      });
    })
  );

  app.post(
    '/api/auth/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const result = await dbPool.query(
        'SELECT id, email, password_hash FROM users WHERE email = $1',
        [email]
      );
      const row = result.rows[0];

      if (!row || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signJwt(row.id, row.email);
      res.json({
        token,
        user: { id: row.id, email: row.email },
      });
    })
  );

  app.get('/api/auth/me', authMiddleware, (req, res) => {
    res.json({ user: { id: req.user.sub, email: req.user.email } });
  });

  // Full Snapshot Sync
  app.get(
    '/api/sync',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const snapshot = await snapshotLoader(req.user.sub);
      res.json(snapshot);
    })
  );

  app.post(
    '/api/sync',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const payloadErr = validateSyncPayload(req.body);
      if (payloadErr) {
        res.status(400).json({ error: payloadErr });
        return;
      }

      const userId = req.user.sub;
      const incoming = req.body || {};
      const client = await dbPool.connect();

      try {
        await client.query('BEGIN');

        if (typeof incoming.dailyTargetMinutes === 'number' && Number.isFinite(incoming.dailyTargetMinutes)) {
          await client.query('UPDATE users SET daily_target_minutes = $1 WHERE id = $2', [
            Math.max(15, Math.min(720, Math.round(incoming.dailyTargetMinutes))),
            userId,
          ]);
        }

        for (const s of incoming.subjects ?? []) {
          if (validateSubjectInput(s)) continue;
          await client.query(
            `
            INSERT INTO subjects (id, user_id, name, color, daily_goal_minutes, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (id) DO UPDATE SET
              name = EXCLUDED.name,
              color = EXCLUDED.color,
              daily_goal_minutes = EXCLUDED.daily_goal_minutes,
              updated_at = EXCLUDED.updated_at
            WHERE subjects.user_id = EXCLUDED.user_id
            `,
            [
              s.id || randomUUID(),
              userId,
              String(s.name).trim(),
              String(s.color || '#6366F1').slice(0, 20),
              Math.round(Number(s.dailyGoalMinutes || 60)),
              s.createdAt || new Date().toISOString(),
              s.updatedAt || new Date().toISOString(),
            ]
          );
        }

        const subjRes = await client.query('SELECT id FROM subjects WHERE user_id = $1', [userId]);
        const validSubjectIds = new Set(subjRes.rows.map((r) => String(r.id)));

        for (const sess of incoming.sessions ?? []) {
          if (validateSessionInput(sess)) continue;
          const sid = sess.subjectId && validSubjectIds.has(sess.subjectId) ? sess.subjectId : null;
          await client.query(
            `
            INSERT INTO study_sessions (id, user_id, subject_id, topic, mode, duration_seconds, started_at, ended_at, date_key, notes, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            ON CONFLICT (id) DO NOTHING
            `,
            [
              sess.id || randomUUID(),
              userId,
              sid,
              String(sess.topic).trim(),
              sess.mode || 'stopwatch',
              Math.round(Number(sess.durationSeconds)),
              sess.startedAt,
              sess.endedAt,
              sess.dateKey,
              String(sess.notes ?? '').slice(0, 2000),
              sess.createdAt || new Date().toISOString(),
            ]
          );
        }

        for (const r of incoming.reminders ?? []) {
          if (validateReminderInput(r)) continue;
          const sid = r.subjectId && validSubjectIds.has(r.subjectId) ? r.subjectId : null;
          await client.query(
            `
            INSERT INTO study_reminders (id, user_id, subject_id, topic, time_hhmm, repeat_mode, days_of_week, scheduled_date, enabled, notes, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (id) DO UPDATE SET
              subject_id = EXCLUDED.subject_id,
              topic = EXCLUDED.topic,
              time_hhmm = EXCLUDED.time_hhmm,
              repeat_mode = EXCLUDED.repeat_mode,
              days_of_week = EXCLUDED.days_of_week,
              scheduled_date = EXCLUDED.scheduled_date,
              enabled = EXCLUDED.enabled,
              notes = EXCLUDED.notes,
              updated_at = EXCLUDED.updated_at
            WHERE study_reminders.user_id = EXCLUDED.user_id AND EXCLUDED.updated_at >= study_reminders.updated_at
            `,
            [
              r.id || randomUUID(),
              userId,
              sid,
              String(r.topic).trim(),
              r.timeHHMM,
              r.repeatMode || 'daily',
              Array.isArray(r.daysOfWeek) ? r.daysOfWeek.map(Number) : [],
              r.scheduledDate ?? null,
              Boolean(r.enabled),
              String(r.notes ?? '').slice(0, 1000),
              r.createdAt || new Date().toISOString(),
              r.updatedAt || new Date().toISOString(),
            ]
          );
        }

        for (const l of incoming.dailyLogs ?? []) {
          if (validateDailyLogInput(l)) continue;
          await client.query(
            `
            INSERT INTO daily_logs (id, user_id, date_key, what_i_learned, key_takeaways, mood, focus_rating, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (user_id, date_key) DO UPDATE SET
              what_i_learned = EXCLUDED.what_i_learned,
              key_takeaways = EXCLUDED.key_takeaways,
              mood = EXCLUDED.mood,
              focus_rating = EXCLUDED.focus_rating,
              updated_at = EXCLUDED.updated_at
            WHERE EXCLUDED.updated_at >= daily_logs.updated_at
            `,
            [
              l.id || randomUUID(),
              userId,
              l.dateKey,
              String(l.whatILearned ?? '').slice(0, 5000),
              Array.isArray(l.keyTakeaways) ? l.keyTakeaways.map(String) : [],
              l.mood ?? 'good',
              Math.round(Number(l.focusRating ?? 4)),
              l.updatedAt || new Date().toISOString(),
            ]
          );
        }

        for (const p of incoming.planItems ?? []) {
          if (validatePlanItemInput(p)) continue;
          const sid = p.subjectId && validSubjectIds.has(p.subjectId) ? p.subjectId : null;
          await client.query(
            `
            INSERT INTO plan_items (id, user_id, target_date, subject_id, title, planned_minutes, completed, priority, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (id) DO UPDATE SET
              target_date = EXCLUDED.target_date,
              subject_id = EXCLUDED.subject_id,
              title = EXCLUDED.title,
              planned_minutes = EXCLUDED.planned_minutes,
              completed = EXCLUDED.completed,
              priority = EXCLUDED.priority,
              updated_at = EXCLUDED.updated_at
            WHERE plan_items.user_id = EXCLUDED.user_id AND EXCLUDED.updated_at >= plan_items.updated_at
            `,
            [
              p.id || randomUUID(),
              userId,
              p.targetDate,
              sid,
              String(p.title).trim(),
              Math.round(Number(p.plannedMinutes || 30)),
              Boolean(p.completed),
              p.priority ?? 'medium',
              p.createdAt || new Date().toISOString(),
              p.updatedAt || new Date().toISOString(),
            ]
          );
        }

        await client.query('COMMIT');
        const merged = await snapshotLoader(userId);
        res.json(merged);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    })
  );

  // Granular REST endpoints (validated & strictly scoped to req.user.sub)
  app.post(
    '/api/subjects',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const errMsg = validateSubjectInput(req.body);
      if (errMsg) {
        res.status(400).json({ error: errMsg });
        return;
      }
      const s = req.body;
      await dbPool.query(
        `
        INSERT INTO subjects (id, user_id, name, color, daily_goal_minutes, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          color = EXCLUDED.color,
          daily_goal_minutes = EXCLUDED.daily_goal_minutes,
          updated_at = EXCLUDED.updated_at
        WHERE subjects.user_id = EXCLUDED.user_id
        `,
        [
          s.id || randomUUID(),
          req.user.sub,
          String(s.name).trim(),
          String(s.color || '#6366F1').slice(0, 20),
          Math.round(Number(s.dailyGoalMinutes || 60)),
          s.createdAt || new Date().toISOString(),
          s.updatedAt || new Date().toISOString(),
        ]
      );
      res.status(201).json({ ok: true });
    })
  );

  app.delete(
    '/api/subjects/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid subject id.' });
        return;
      }
      await dbPool.query('DELETE FROM subjects WHERE id = $1 AND user_id = $2', [id, req.user.sub]);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/sessions',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const errMsg = validateSessionInput(req.body);
      if (errMsg) {
        res.status(400).json({ error: errMsg });
        return;
      }
      const s = req.body;
      const ownedSubjectId = await resolveOwnedSubjectId(dbPool, req.user.sub, s.subjectId);
      await dbPool.query(
        `
        INSERT INTO study_sessions (id, user_id, subject_id, topic, mode, duration_seconds, started_at, ended_at, date_key, notes, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO NOTHING
        `,
        [
          s.id || randomUUID(),
          req.user.sub,
          ownedSubjectId,
          String(s.topic).trim(),
          s.mode || 'stopwatch',
          Math.round(Number(s.durationSeconds)),
          s.startedAt,
          s.endedAt,
          s.dateKey,
          String(s.notes ?? '').slice(0, 2000),
          s.createdAt || new Date().toISOString(),
        ]
      );
      res.status(201).json({ ok: true });
    })
  );

  app.delete(
    '/api/sessions/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid session id.' });
        return;
      }
      await dbPool.query('DELETE FROM study_sessions WHERE id = $1 AND user_id = $2', [
        id,
        req.user.sub,
      ]);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/reminders',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const errMsg = validateReminderInput(req.body);
      if (errMsg) {
        res.status(400).json({ error: errMsg });
        return;
      }
      const r = req.body;
      const ownedSubjectId = await resolveOwnedSubjectId(dbPool, req.user.sub, r.subjectId);
      await dbPool.query(
        `
        INSERT INTO study_reminders (id, user_id, subject_id, topic, time_hhmm, repeat_mode, days_of_week, scheduled_date, enabled, notes, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (id) DO UPDATE SET
          subject_id = EXCLUDED.subject_id,
          topic = EXCLUDED.topic,
          time_hhmm = EXCLUDED.time_hhmm,
          repeat_mode = EXCLUDED.repeat_mode,
          days_of_week = EXCLUDED.days_of_week,
          scheduled_date = EXCLUDED.scheduled_date,
          enabled = EXCLUDED.enabled,
          notes = EXCLUDED.notes,
          updated_at = EXCLUDED.updated_at
        WHERE study_reminders.user_id = EXCLUDED.user_id
        `,
        [
          r.id || randomUUID(),
          req.user.sub,
          ownedSubjectId,
          String(r.topic).trim(),
          r.timeHHMM,
          r.repeatMode || 'daily',
          Array.isArray(r.daysOfWeek) ? r.daysOfWeek.map(Number) : [],
          r.scheduledDate ?? null,
          Boolean(r.enabled ?? true),
          String(r.notes ?? '').slice(0, 1000),
          r.createdAt || new Date().toISOString(),
          r.updatedAt || new Date().toISOString(),
        ]
      );
      res.status(201).json({ ok: true });
    })
  );

  app.patch(
    '/api/reminders/:id/toggle',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid reminder id.' });
        return;
      }
      await dbPool.query(
        'UPDATE study_reminders SET enabled = NOT enabled, updated_at = $1 WHERE id = $2 AND user_id = $3',
        [new Date().toISOString(), id, req.user.sub]
      );
      res.json({ ok: true });
    })
  );

  app.delete(
    '/api/reminders/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid reminder id.' });
        return;
      }
      await dbPool.query('DELETE FROM study_reminders WHERE id = $1 AND user_id = $2', [
        id,
        req.user.sub,
      ]);
      res.json({ ok: true });
    })
  );

  app.put(
    '/api/daily-logs',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const errMsg = validateDailyLogInput(req.body);
      if (errMsg) {
        res.status(400).json({ error: errMsg });
        return;
      }
      const l = req.body;
      await dbPool.query(
        `
        INSERT INTO daily_logs (id, user_id, date_key, what_i_learned, key_takeaways, mood, focus_rating, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (user_id, date_key) DO UPDATE SET
          what_i_learned = EXCLUDED.what_i_learned,
          key_takeaways = EXCLUDED.key_takeaways,
          mood = EXCLUDED.mood,
          focus_rating = EXCLUDED.focus_rating,
          updated_at = EXCLUDED.updated_at
        `,
        [
          l.id || randomUUID(),
          req.user.sub,
          l.dateKey,
          String(l.whatILearned ?? '').slice(0, 5000),
          Array.isArray(l.keyTakeaways) ? l.keyTakeaways.map(String) : [],
          l.mood ?? 'good',
          Math.round(Number(l.focusRating ?? 4)),
          l.updatedAt || new Date().toISOString(),
        ]
      );
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/plan-items',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const errMsg = validatePlanItemInput(req.body);
      if (errMsg) {
        res.status(400).json({ error: errMsg });
        return;
      }
      const p = req.body;
      const ownedSubjectId = await resolveOwnedSubjectId(dbPool, req.user.sub, p.subjectId);
      await dbPool.query(
        `
        INSERT INTO plan_items (id, user_id, target_date, subject_id, title, planned_minutes, completed, priority, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          planned_minutes = EXCLUDED.planned_minutes,
          completed = EXCLUDED.completed,
          priority = EXCLUDED.priority,
          updated_at = EXCLUDED.updated_at
        WHERE plan_items.user_id = EXCLUDED.user_id
        `,
        [
          p.id || randomUUID(),
          req.user.sub,
          p.targetDate,
          ownedSubjectId,
          String(p.title).trim(),
          Math.round(Number(p.plannedMinutes || 30)),
          Boolean(p.completed ?? false),
          p.priority || 'medium',
          p.createdAt || new Date().toISOString(),
          p.updatedAt || new Date().toISOString(),
        ]
      );
      res.status(201).json({ ok: true });
    })
  );

  app.patch(
    '/api/plan-items/:id/toggle',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid plan item id.' });
        return;
      }
      await dbPool.query(
        'UPDATE plan_items SET completed = NOT completed, updated_at = $1 WHERE id = $2 AND user_id = $3',
        [new Date().toISOString(), id, req.user.sub]
      );
      res.json({ ok: true });
    })
  );

  app.delete(
    '/api/plan-items/:id',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      if (!isValidUuid(id)) {
        res.status(400).json({ error: 'Invalid plan item id.' });
        return;
      }
      await dbPool.query('DELETE FROM plan_items WHERE id = $1 AND user_id = $2', [
        id,
        req.user.sub,
      ]);
      res.json({ ok: true });
    })
  );

  app.put(
    '/api/settings/daily-target',
    authMiddleware,
    asyncHandler(async (req, res) => {
      const raw = Number(req.body?.dailyTargetMinutes);
      if (!Number.isFinite(raw)) {
        res.status(400).json({ error: 'dailyTargetMinutes must be a valid number.' });
        return;
      }
      const mins = Math.max(15, Math.min(720, Math.round(raw)));
      await dbPool.query('UPDATE users SET daily_target_minutes = $1 WHERE id = $2', [
        mins,
        req.user.sub,
      ]);
      res.json({ ok: true, dailyTargetMinutes: mins });
    })
  );

  // 404 handler for unknown API routes
  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  // Centralized error handler — never leak stack traces or SQL internals in production
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error('[StudyFlow API Error]', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({
      error: isProd ? 'Internal server error.' : err instanceof Error ? err.message : 'Internal server error.',
    });
  });

  return app;
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  const PORT = Number(process.env.PORT || 4000);
  const HOST = process.env.HOST || '0.0.0.0';

  assertAuthConfig();

  initDatabase()
    .then(() => {
      const app = createApp();
      const server = app.listen(PORT, HOST, () => {
        console.log(`StudyFlow backend listening on ${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`);
      });

      const shutdown = (signal) => {
        console.log(`Received ${signal}. Closing server gracefully...`);
        server.close(() => {
          closeDatabase()
            .then(() => process.exit(0))
            .catch(() => process.exit(1));
        });
      };

      process.on('SIGTERM', () => shutdown('SIGTERM'));
      process.on('SIGINT', () => shutdown('SIGINT'));
    })
    .catch((err) => {
      console.error('Failed to initialize PostgreSQL database:', err.message);
      process.exit(1);
    });
}
