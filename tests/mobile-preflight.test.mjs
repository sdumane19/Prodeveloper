import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = resolve(process.cwd(), 'scripts/mobile-preflight.mjs');

function runPreflight({ platform = 'android', api = 'https://api.promptx.example', native = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'promptx-mobile-preflight-'));
  try {
    mkdirSync(join(cwd, 'dist', 'icons'), { recursive: true });
    writeFileSync(join(cwd, 'dist', 'index.html'), '<!doctype html><title>PROMPTX AI</title>');
    writeFileSync(join(cwd, 'dist', 'manifest.webmanifest'), '{}');
    writeFileSync(join(cwd, 'dist', 'icons', 'promptx.svg'), '<svg/>');
    if (native) mkdirSync(join(cwd, platform), { recursive: true });
    const env = { ...process.env };
    if (api === null) delete env.VITE_API_BASE_URL;
    else env.VITE_API_BASE_URL = api;
    const result = spawnSync(process.execPath, [script, platform], { cwd, env, encoding: 'utf8' });
    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('mobile preflight rejects an unsupported platform', () => {
  const result = spawnSync(process.execPath, [script, 'windows'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage:/);
});

test('mobile preflight rejects a missing native project folder', () => {
  const result = runPreflight({ native: false });
  assert.equal(result.status, 1);
  assert.match(result.output, /Native project folder/);
});

test('mobile preflight requires a production API origin', () => {
  const result = runPreflight({ api: null });
  assert.equal(result.status, 1);
  assert.match(result.output, /VITE_API_BASE_URL is required/);
});

test('mobile preflight rejects insecure and non-origin API URLs', () => {
  for (const api of ['http://api.promptx.example', 'https://api.promptx.example/v1', 'https://user:pass@api.promptx.example']) {
    const result = runPreflight({ api });
    assert.equal(result.status, 1, api);
    assert.match(result.output, /VITE_API_BASE_URL must be/);
  }
});

test('mobile preflight accepts a valid HTTPS origin when platform assets exist', () => {
  const result = runPreflight();
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /preflight passed/);
});
