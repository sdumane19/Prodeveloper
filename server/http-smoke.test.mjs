import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';

async function reservePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function waitForHealth(baseUrl, child, timeoutMs = 12_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`API process exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return response;
      lastError = new Error(`Health returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw lastError || new Error('API did not become healthy before timeout.');
}

test('production-like HTTP smoke checks cover health, request validation and disabled builds', async t => {
  const port = await reservePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const env = { ...process.env, API_PORT: String(port), NODE_ENV: 'test', PROMPTX_BUILD_ENABLED: 'false', PROMPTX_ALLOWED_ORIGINS: 'https://mobile.promptx.test' };
  for (const key of ['DATABASE_URL', 'AI_API_KEY', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_OAUTH_REDIRECT_URI', 'GITHUB_TOKEN_ENCRYPTION_KEY']) {
    delete env[key];
  }

  const child = spawn(process.execPath, ['server/index.mjs'], {
    cwd: process.cwd(),
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise(resolve => child.once('exit', resolve)),
        new Promise(resolve => setTimeout(resolve, 3000))
      ]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  });

  const health = await waitForHealth(baseUrl, child);
  const healthBody = await health.json();
  assert.equal(healthBody.ok, true);
  assert.equal(healthBody.service, 'promptx-planning-api');
  assert.equal(healthBody.aiConfigured, false);
  assert.equal(healthBody.buildRunnerEnabled, false);
  assert.equal(healthBody.accountStorageConfigured, false);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');

  const wrongContentType = await fetch(`${baseUrl}/api/qa`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '{}'
  });
  assert.equal(wrongContentType.status, 415);
  assert.equal((await wrongContentType.json()).error, 'JSON_REQUIRED');

  const invalidJson = await fetch(`${baseUrl}/api/qa`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{not-json'
  });
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json()).error, 'INVALID_JSON');

  const wrongProjectType = await fetch(`${baseUrl}/api/qa`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: '3D Game', files: [] })
  });
  assert.equal(wrongProjectType.status, 400);
  assert.equal((await wrongProjectType.json()).error, 'WEB_QA_PROJECT_TYPE');

  const disabledBuild = await fetch(`${baseUrl}/api/build`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: '3D Game', files: [] })
  });
  assert.equal(disabledBuild.status, 503);
  assert.equal((await disabledBuild.json()).error, 'BUILD_RUNNER_DISABLED');

  const mobilePreflight = await fetch(`${baseUrl}/api/mobile/auth/login`, {
    method: 'OPTIONS',
    headers: {
      origin: 'https://mobile.promptx.test',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type'
    }
  });
  assert.equal(mobilePreflight.status, 204);
  assert.equal(mobilePreflight.headers.get('access-control-allow-origin'), 'https://mobile.promptx.test');
  assert.match(mobilePreflight.headers.get('access-control-allow-headers') || '', /Authorization/);

  const rejectedPreflight = await fetch(`${baseUrl}/api/mobile/auth/login`, {
    method: 'OPTIONS',
    headers: { origin: 'https://unlisted.example', 'access-control-request-method': 'POST' }
  });
  assert.equal(rejectedPreflight.status, 403);
  assert.equal((await rejectedPreflight.json()).error, 'ORIGIN_REJECTED');

  const missingRoute = await fetch(`${baseUrl}/api/not-a-real-route`);
  assert.equal(missingRoute.status, 404);
  assert.equal((await missingRoute.json()).error, 'NOT_FOUND');

});
