import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAuthStore,
  clearSessionCookie,
  isSameOriginRequest,
  readSessionCookie,
  readBearerToken,
  sessionCookie
} from './auth-store.mjs';

test('session cookie is HttpOnly, SameSite Strict and scoped to the site root', () => {
  const expiresAt = new Date('2030-01-01T00:00:00.000Z');
  const cookie = sessionCookie('sample-token', expiresAt);
  assert.match(cookie, /^promptx_session=sample-token;/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Expires=/);
});

test('production session cookies include Secure', () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.match(sessionCookie('sample-token', new Date()), /; Secure$/);
    assert.match(clearSessionCookie(), /; Secure$/);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('session cookie reader extracts the session value', () => {
  const req = { headers: { cookie: 'theme=dark; promptx_session=abc123; other=value' } };
  assert.equal(readSessionCookie(req), 'abc123');
});

test('malformed encoded session cookies are rejected safely', () => {
  const req = { headers: { cookie: 'promptx_session=%E0%A4%A' } };
  assert.equal(readSessionCookie(req), '');
});

test('origin validation accepts only an explicitly configured exact origin', () => {
  const previous = process.env.PROMPTX_ALLOWED_ORIGINS;
  process.env.PROMPTX_ALLOWED_ORIGINS = 'https://app.promptx.example,https://staging.promptx.example';
  try {
    assert.equal(isSameOriginRequest({ headers: { origin: 'https://app.promptx.example', host: 'app.promptx.example' } }), true);
    assert.equal(isSameOriginRequest({ headers: { origin: 'https://app.promptx.example.attacker.test', host: 'app.promptx.example' } }), false);
    assert.equal(isSameOriginRequest({ headers: { host: 'app.promptx.example' } }), false);
  } finally {
    if (previous === undefined) delete process.env.PROMPTX_ALLOWED_ORIGINS;
    else process.env.PROMPTX_ALLOWED_ORIGINS = previous;
  }
});

test('origin validation falls back to exact request host when no allowlist is configured', () => {
  const previous = process.env.PROMPTX_ALLOWED_ORIGINS;
  delete process.env.PROMPTX_ALLOWED_ORIGINS;
  try {
    assert.equal(isSameOriginRequest({ headers: { origin: 'https://app.promptx.example', host: 'app.promptx.example' } }), true);
    assert.equal(isSameOriginRequest({ headers: { origin: 'https://evil.example', host: 'app.promptx.example' } }), false);
  } finally {
    if (previous !== undefined) process.env.PROMPTX_ALLOWED_ORIGINS = previous;
  }
});


test('database readiness reports unavailable when no pool is initialized', async () => {
  assert.deepEqual(await checkAuthStore(), { configured: false, connected: false });
});

test('bearer token reader accepts only a well-formed Authorization header', () => {
  const token = 'A'.repeat(43);
  assert.equal(readBearerToken({ headers: { authorization: 'Bearer ' + token } }), token);
  assert.equal(readBearerToken({ headers: { authorization: 'Basic ' + token } }), '');
  assert.equal(readBearerToken({ headers: { authorization: 'Bearer short' } }), '');
  assert.equal(readBearerToken({ headers: {} }), '');
});
