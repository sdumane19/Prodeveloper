import test from 'node:test';
import assert from 'node:assert/strict';
import { validateWebProject } from './web-qa.mjs';

const base = [
  { path: 'index.html', content: '<!doctype html><html><head><title>Demo</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="styles.css"><script src="app.js"></script></head><body><main><h1>Hello</h1></main></body></html>' },
  { path: 'styles.css', content: 'main { display: grid; }' },
  { path: 'app.js', content: 'document.querySelector("main");' }
];

test('web QA passes a coherent local HTML, CSS and JavaScript project', () => {
  const report = validateWebProject(base);
  assert.equal(report.status, 'passed');
  assert.ok(report.checks.every(check => check.status === 'passed'));
});

test('web QA reports missing local references and invalid JavaScript', () => {
  const files = [
    { ...base[0], content: base[0].content.replace('styles.css', 'missing.css') },
    base[1],
    { ...base[2], content: 'function broken( {' }
  ];
  const report = validateWebProject(files);
  assert.equal(report.status, 'failed');
  assert.ok(report.issues.some(issue => issue.check === 'Local asset references'));
  assert.ok(report.issues.some(issue => issue.check === 'JavaScript syntax'));
});

test('web QA reports recommendations without failing otherwise valid projects', () => {
  const files = [
    { path: 'index.html', content: '<html><head><title>Simple</title></head><body><p>Hi</p></body></html>' },
    { path: 'styles.css', content: 'p { color: navy; }' }
  ];
  const report = validateWebProject(files);
  assert.equal(report.status, 'passed_with_warnings');
  assert.ok(report.checks.some(check => check.status === 'warning'));
});

test('web QA rejects unsafe and duplicate paths', () => {
  assert.throws(() => validateWebProject([...base, { path: '../escape.js', content: '' }]), /UNSAFE_WEB_QA_PATH/);
  assert.throws(() => validateWebProject([...base, { path: 'app.js', content: '' }]), /DUPLICATE_WEB_QA_PATH/);
});
