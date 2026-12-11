import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createSupabaseContext } from '@supabase/server';

import { ensureUserRecord } from './db.js';

const DEFAULT_DEV_SECRET = 'studyflow-dev-secret-change-in-production';

function getJwtSecret() {
  return (process.env.JWT_SECRET || DEFAULT_DEV_SECRET).trim();
}

export function assertAuthConfig() {
  if (process.env.NODE_ENV === 'production') {
    const secret = getJwtSecret();
    const hasSupabase = Boolean((process.env.SUPABASE_URL || '').trim());
    if (!hasSupabase && (secret === DEFAULT_DEV_SECRET || secret.length < 32)) {
      throw new Error(
        'JWT_SECRET must be set to a strong secret (32+ chars) in production when SUPABASE_URL is not configured.'
      );
    }
  }
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const derivedBuf = scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return timingSafeEqual(derivedBuf, originalBuf);
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signJwt(userId, email, ttlSeconds = 60 * 60 * 24 * 7) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = {
    sub: userId,
    email,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = base64UrlEncode(
    createHmac('sha256', getJwtSecret()).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${signature}`;
}

export function verifyJwt(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = base64UrlEncode(
    createHmac('sha256', getJwtSecret()).update(`${header}.${body}`).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function verifySupabaseBearerHeader(authorizationHeader) {
  if (!process.env.SUPABASE_URL || !authorizationHeader) return null;
  try {
    const req = new Request('http://localhost/auth-verify', {
      headers: { authorization: authorizationHeader },
    });
    const { data: ctx, error } = await createSupabaseContext(req, { auth: 'user' });
    if (error || !ctx) return null;
    const sub = ctx.userClaims?.id || ctx.jwtClaims?.sub;
    if (!sub) return null;
    return {
      sub: String(sub),
      email: String(ctx.userClaims?.email || ctx.jwtClaims?.email || '').toLowerCase(),
      provider: 'supabase',
    };
  } catch {
    return null;
  }
}

export function createRequireAuth({
  verifyLocal = verifyJwt,
  verifySupabase = verifySupabaseBearerHeader,
  ensureUser = ensureUserRecord,
} = {}) {
  return async function requireAuthMiddleware(req, res, next) {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing Authorization Bearer token.' });
        return;
      }

      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        res.status(401).json({ error: 'Missing Authorization Bearer token.' });
        return;
      }

      // 1. Check local HS256 JWT (fast synchronous check)
      const localPayload = verifyLocal(token);
      if (localPayload) {
        req.user = localPayload;
        next();
        return;
      }

      // 2. Check Supabase Auth JWT (via @supabase/server + JWKS)
      const supaPayload = await verifySupabase(header);
      if (supaPayload) {
        await ensureUser(supaPayload.sub, supaPayload.email);
        req.user = supaPayload;
        next();
        return;
      }

      res.status(401).json({ error: 'Invalid or expired token.' });
    } catch (err) {
      next(err);
    }
  };
}

export const requireAuth = createRequireAuth();
