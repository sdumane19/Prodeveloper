import { Pool } from 'pg';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

let pool;
const hash = value => createHash('sha256').update(value).digest('hex');
function encryptionKey() {
  const raw = process.env.GITHUB_TOKEN_ENCRYPTION_KEY || '';
  if (!/^[a-f0-9]{64}$/i.test(raw)) throw new Error('GITHUB_ENCRYPTION_KEY_NOT_CONFIGURED');
  return Buffer.from(raw, 'hex');
}
function encrypt(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
}
function decrypt(value) {
  const [iv, tag, data] = value.split('.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}
export function githubOAuthConfigured() {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.GITHUB_OAUTH_REDIRECT_URI && process.env.GITHUB_TOKEN_ENCRYPTION_KEY);
}
export async function initializeGitHubStore() {
  if (!process.env.DATABASE_URL) return;
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000, ...(process.env.PROMPTX_DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}) });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS promptx_github_states (
      state_hash TEXT PRIMARY KEY, user_id UUID NOT NULL REFERENCES promptx_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS promptx_github_connections (
      user_id UUID PRIMARY KEY REFERENCES promptx_users(id) ON DELETE CASCADE,
      github_user_id BIGINT NOT NULL, github_login TEXT NOT NULL, encrypted_token TEXT NOT NULL,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS promptx_github_states_expiry_idx ON promptx_github_states(expires_at);
  `);
}
export async function createGitHubState(userId) {
  const state = randomBytes(32).toString('base64url');
  await pool.query('INSERT INTO promptx_github_states(state_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL \'10 minutes\')', [hash(state), userId]);
  return state;
}
export async function consumeGitHubState(state) {
  if (!state || typeof state !== 'string' || state.length > 200) return null;
  const result = await pool.query('DELETE FROM promptx_github_states WHERE state_hash=$1 AND expires_at>NOW() RETURNING user_id', [hash(state)]);
  return result.rows[0]?.user_id || null;
}
export async function saveGitHubConnection(userId, githubUser, token) {
  await pool.query(`INSERT INTO promptx_github_connections(user_id,github_user_id,github_login,encrypted_token)
    VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET github_user_id=EXCLUDED.github_user_id,github_login=EXCLUDED.github_login,encrypted_token=EXCLUDED.encrypted_token,connected_at=NOW()`,
    [userId, githubUser.id, githubUser.login, encrypt(token)]);
}
export async function getGitHubConnection(userId) {
  const result = await pool.query('SELECT github_user_id,github_login,connected_at FROM promptx_github_connections WHERE user_id=$1', [userId]);
  const row = result.rows[0];
  return row ? { id: String(row.github_user_id), login: row.github_login, connectedAt: row.connected_at } : null;
}
export async function getGitHubToken(userId) {
  const result = await pool.query('SELECT encrypted_token FROM promptx_github_connections WHERE user_id=$1', [userId]);
  return result.rows[0] ? decrypt(result.rows[0].encrypted_token) : null;
}
export async function deleteGitHubConnection(userId) {
  await pool.query('DELETE FROM promptx_github_connections WHERE user_id=$1', [userId]);
}
export async function closeGitHubStore() {
  if (!pool) return;
  const current = pool; pool = undefined; await current.end();
}
