import { Pool } from 'pg';
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const SESSION_DAYS = 30;
const MOBILE_SESSION_DAYS = 7;
const SESSION_COOKIE = 'promptx_session';

let pool;

const hashToken = token => createHash('sha256').update(token).digest('hex');
const publicUser = row => ({ id: row.id, email: row.email, createdAt: row.created_at });

export function isAuthConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function initializeAuthStore() {
  if (!isAuthConfigured()) return false;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ...(process.env.PROMPTX_DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {})
  });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS promptx_users (
      id UUID PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS promptx_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES promptx_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS promptx_sessions_expiry_idx ON promptx_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS promptx_mobile_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES promptx_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS promptx_mobile_sessions_expiry_idx ON promptx_mobile_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS promptx_projects (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES promptx_users(id) ON DELETE CASCADE,
      project JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS promptx_projects_owner_idx ON promptx_projects(user_id, updated_at DESC);
  `);
  return true;
}

function requirePool() {
  if (!pool) {
    const error = new Error('ACCOUNT_STORAGE_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  return pool;
}

async function passwordDigest(password, salt = randomBytes(16).toString('hex')) {
  const key = await scrypt(password, salt, 64);
  return { salt, digest: Buffer.from(key).toString('hex') };
}

export async function registerAccount(emailInput, password) {
  const db = requirePool();
  const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    const error = new Error('INVALID_EMAIL'); error.status = 400; throw error;
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    const error = new Error('WEAK_PASSWORD'); error.status = 400; throw error;
  }
  const { salt, digest } = await passwordDigest(password);
  try {
    const result = await db.query(
      'INSERT INTO promptx_users (id,email,password_hash) VALUES ($1,$2,$3) RETURNING id,email,created_at',
      [randomUUID(), email, salt + ':' + digest]
    );
    return publicUser(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      const conflict = new Error('ACCOUNT_EXISTS'); conflict.status = 409; throw conflict;
    }
    throw error;
  }
}

export async function loginAccount(emailInput, password) {
  const db = requirePool();
  const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';
  const result = await db.query('SELECT id,email,password_hash,created_at FROM promptx_users WHERE email=$1', [email]);
  const row = result.rows[0];
  if (!row || typeof password !== 'string') return null;
  const [salt, expectedHex] = row.password_hash.split(':');
  const { digest } = await passwordDigest(password, salt);
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = Buffer.from(digest, 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return publicUser(row);
}

export async function createSession(userId) {
  const db = requirePool();
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.query('INSERT INTO promptx_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)', [hashToken(token), userId, expiresAt]);
  return { token, expiresAt };
}

export async function findSession(token) {
  if (!token) return null;
  const db = requirePool();
  const result = await db.query(
    'SELECT u.id,u.email,u.created_at FROM promptx_sessions s JOIN promptx_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()',
    [hashToken(token)]
  );
  return result.rows[0] ? publicUser(result.rows[0]) : null;
}

export async function deleteSession(token) {
  if (token) await requirePool().query('DELETE FROM promptx_sessions WHERE token_hash=$1', [hashToken(token)]);
}

export async function createMobileSession(userId) {
  const db = requirePool();
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + MOBILE_SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.query('INSERT INTO promptx_mobile_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)', [hashToken(token), userId, expiresAt]);
  return { token, expiresAt };
}

export async function findMobileSession(token) {
  if (!token || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) return null;
  const result = await requirePool().query(
    'SELECT u.id,u.email,u.created_at FROM promptx_mobile_sessions s JOIN promptx_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()',
    [hashToken(token)]
  );
  return result.rows[0] ? publicUser(result.rows[0]) : null;
}

export async function deleteMobileSession(token) {
  if (token && /^[A-Za-z0-9_-]{40,64}$/.test(token)) {
    await requirePool().query('DELETE FROM promptx_mobile_sessions WHERE token_hash=$1', [hashToken(token)]);
  }
}

export function readBearerToken(req) {
  const header = req.headers.authorization || '';
  const match = /^Bearer ([A-Za-z0-9_-]{40,64})$/i.exec(header);
  return match ? match[1] : '';
}

export async function listUserProjects(userId) {
  const result = await requirePool().query(
    'SELECT id,project,updated_at FROM promptx_projects WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100',
    [userId]
  );
  return result.rows.map(row => ({ id: row.id, project: row.project, updatedAt: row.updated_at }));
}

export async function saveUserProject(userId, project) {
  if (!project || typeof project !== 'object' || Array.isArray(project) || JSON.stringify(project).length > 1_000_000) {
    const error = new Error('INVALID_PROJECT'); error.status = 400; throw error;
  }
  const id = typeof project.cloudId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(project.cloudId) ? project.cloudId : randomUUID();
  const result = await requirePool().query(
    `INSERT INTO promptx_projects (id,user_id,project,updated_at) VALUES ($1,$2,$3,NOW())
     ON CONFLICT (id) DO UPDATE SET project=EXCLUDED.project,updated_at=NOW()
     WHERE promptx_projects.user_id=EXCLUDED.user_id
     RETURNING id,project,updated_at`,
    [id, userId, JSON.stringify(project)]
  );
  if (!result.rows[0]) {
    const error = new Error('PROJECT_NOT_FOUND'); error.status = 404; throw error;
  }
  return { id: result.rows[0].id, project: result.rows[0].project, updatedAt: result.rows[0].updated_at };
}

export async function deleteUserProject(userId, id) {
  const result = await requirePool().query('DELETE FROM promptx_projects WHERE id=$1 AND user_id=$2', [id, userId]);
  return result.rowCount > 0;
}

export function sessionCookie(token, expiresAt) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Expires=${expiresAt.toUTCString()}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export function readSessionCookie(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.split(';').map(part => part.trim()).find(part => part.startsWith(SESSION_COOKIE + '='));
  if (!match) return '';
  try { return decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)); } catch { return ''; }
}

export function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const configured = (process.env.PROMPTX_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
    if (configured.length) return configured.includes(parsed.origin);
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    return parsed.host === host;
  } catch {
    return false;
  }
}


export async function checkAuthStore() {
  if (!pool) return { configured: false, connected: false };
  try {
    await pool.query('SELECT 1');
    return { configured: true, connected: true };
  } catch {
    return { configured: true, connected: false };
  }
}

export async function closeAuthStore() {
  if (!pool) return;
  const current = pool;
  pool = undefined;
  await current.end();
}
