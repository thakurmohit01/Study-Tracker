import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

import { createRequireAuth, hashPassword, signJwt, verifyJwt, verifyPassword } from '../src/auth.js';
import { createApp } from '../src/server.js';

function createMockDb() {
  const state = {
    failHealth: false,
    throwOnQuery: false,
    users: new Map(),
    subjects: new Map(), // id -> { id, user_id, name }
    sessions: new Map(), // id -> { id, user_id, subject_id, topic, duration_seconds }
  };

  const query = async (sql, params = []) => {
    if (state.throwOnQuery) {
      throw new Error('FATAL: password authentication failed for user "postgres"');
    }
    const text = sql.trim();

    if (text === 'SELECT 1') {
      if (state.failHealth) throw new Error('Connection refused');
      return { rows: [{ '?column?': 1 }], rowCount: 1 };
    }

    if (text.startsWith('SELECT id FROM subjects WHERE id = $1 AND user_id = $2')) {
      const [id, userId] = params;
      const s = state.subjects.get(id);
      if (s && s.user_id === userId) return { rows: [{ id }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    }

    if (text.startsWith('INSERT INTO study_sessions')) {
      const [id, userId, subjectId, topic, _mode, durationSeconds] = params;
      if (!state.sessions.has(id)) {
        state.sessions.set(id, { id, user_id: userId, subject_id: subjectId, topic, duration_seconds: durationSeconds });
      }
      return { rows: [], rowCount: 1 };
    }

    if (text.startsWith('DELETE FROM study_sessions WHERE id = $1 AND user_id = $2')) {
      const [id, userId] = params;
      const existing = state.sessions.get(id);
      if (existing && existing.user_id === userId) {
        state.sessions.delete(id);
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    return { rows: [], rowCount: 0 };
  };

  return {
    state,
    pool: {
      query,
      connect: async () => ({
        query,
        release: () => {},
      }),
    },
  };
}

async function startTestServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

test('Password hashing and JWT sign/verify', () => {
  const hashed = hashPassword('StrongPass123!');
  assert.equal(verifyPassword('StrongPass123!', hashed), true);
  assert.equal(verifyPassword('WrongPass123!', hashed), false);

  const uid = randomUUID();
  const token = signJwt(uid, 'student@example.com', 3600);
  const decoded = verifyJwt(token);
  assert.equal(decoded.sub, uid);
  assert.equal(decoded.email, 'student@example.com');

  const expired = signJwt(uid, 'student@example.com', -10);
  assert.equal(verifyJwt(expired), null);
});

test('Health endpoint, security headers, and DB failure handling', async () => {
  const mock = createMockDb();
  const app = createApp({ dbPool: mock.pool, disableRateLimit: true });
  const { server, baseUrl } = await startTestServer(app);

  try {
    const okRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(okRes.headers.get('x-powered-by'), null);
    const okBody = await okRes.json();
    assert.equal(okBody.status, 'ok');

    mock.state.failHealth = true;
    const failRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(failRes.status, 503);
    const failBody = await failRes.json();
    assert.equal(failBody.error, 'Database unavailable.');
  } finally {
    server.close();
  }
});

test('Auth protection, Supabase JWT bridge, input validation, and cross-user isolation', async () => {
  const mock = createMockDb();
  const userA = randomUUID();
  const userB = randomUUID();
  const subjectA = randomUUID();
  const sessionA = randomUUID();

  mock.state.subjects.set(subjectA, { id: subjectA, user_id: userA, name: 'Physics' });
  mock.state.sessions.set(sessionA, {
    id: sessionA,
    user_id: userA,
    subject_id: subjectA,
    topic: 'Mechanics',
    duration_seconds: 1800,
  });

  const provisionedUsers = [];
  const authMiddleware = createRequireAuth({
    verifySupabase: async (header) => {
      if (header === 'Bearer supabase-token-user-b') {
        return { sub: userB, email: 'userb@example.com', provider: 'supabase' };
      }
      return null;
    },
    ensureUser: async (sub, email) => {
      provisionedUsers.push({ sub, email });
    },
  });

  const app = createApp({ dbPool: mock.pool, authMiddleware, disableRateLimit: true });
  const { server, baseUrl } = await startTestServer(app);

  try {
    // 1. Unauthenticated request blocked
    const unauth = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauth.status, 401);

    // 2. Supabase JWT accepted & auto-provisioned
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer supabase-token-user-b' },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.id, userB);
    assert.equal(provisionedUsers.length, 1);

    // 3. Invalid session payload rejected with 400
    const badSess = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer supabase-token-user-b',
      },
      body: JSON.stringify({
        topic: 'Bad duration',
        durationSeconds: -50,
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
        dateKey: '2026-12-11',
      }),
    });
    assert.equal(badSess.status, 400);

    // 4. Invalid UUID on delete rejected with 400
    const badDel = await fetch(`${baseUrl}/api/sessions/not-a-uuid`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer supabase-token-user-b' },
    });
    assert.equal(badDel.status, 400);

    // 5. Cross-user isolation: User B cannot delete User A's session
    await fetch(`${baseUrl}/api/sessions/${sessionA}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer supabase-token-user-b' },
    });
    assert.equal(mock.state.sessions.has(sessionA), true);

    // 6. Cross-user isolation: User B cannot link User A's subjectId to their session
    const sessionB = randomUUID();
    const createB = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer supabase-token-user-b',
      },
      body: JSON.stringify({
        id: sessionB,
        subjectId: subjectA,
        topic: 'Attempted cross-subject',
        mode: 'stopwatch',
        durationSeconds: 600,
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString(),
        dateKey: '2026-12-11',
      }),
    });
    assert.equal(createB.status, 201);
    assert.equal(mock.state.sessions.get(sessionB).subject_id, null);
  } finally {
    server.close();
  }
});

test('Production error handler does not leak internal SQL errors', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const mock = createMockDb();
  mock.state.throwOnQuery = true;

  const uid = randomUUID();
  const token = signJwt(uid, 'prod@example.com');
  const app = createApp({ dbPool: mock.pool, disableRateLimit: true });
  const { server, baseUrl } = await startTestServer(app);

  try {
    const res = await fetch(`${baseUrl}/api/sessions/${randomUUID()}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, 'Internal server error.');
  } finally {
    process.env.NODE_ENV = prevEnv;
    server.close();
  }
});
