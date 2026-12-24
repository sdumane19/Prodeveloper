import vm from 'node:vm';

const MAX_FILES = 8;
const MAX_FILE_CHARS = 16_000;
const MAX_TOTAL_CHARS = 60_000;

function fail(code) { const error = new Error(code); error.status = 400; throw error; }

function validateFiles(files) {
  if (!Array.isArray(files) || files.length < 2 || files.length > MAX_FILES) fail('INVALID_WEB_QA_FILES');
  const seen = new Set();
  let total = 0;
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') fail('INVALID_WEB_QA_FILES');
    const path = file.path;
    if (path.length > 140 || path.startsWith('/') || path.includes('\\\\') ||
      path.split('/').some(part => !part || part === '.' || part === '..' || part.startsWith('.')) ||
      !/^[a-zA-Z0-9_./-]+$/.test(path) ||
      path.split('/').some(part => ['node_modules', '.git', '.env', 'secret', 'secrets', 'credential', 'credentials'].includes(part.toLowerCase()))) {
      fail('UNSAFE_WEB_QA_PATH');
    }
    if (seen.has(path)) fail('DUPLICATE_WEB_QA_PATH');
    if (file.content.length > MAX_FILE_CHARS) fail('WEB_QA_FILE_TOO_LARGE');
    seen.add(path);
    total += file.content.length;
  }
  if (total > MAX_TOTAL_CHARS) fail('WEB_QA_PROJECT_TOO_LARGE');
  return new Map(files.map(file => [file.path, file.content]));
}

function normalizeLocalReference(reference) {
  const clean = reference.split(/[?#]/, 1)[0].trim();
  if (!clean || clean.startsWith('#') || clean.startsWith('data:') || clean.startsWith('blob:')) return null;
  if (/^(https?:)?\/\//i.test(clean) || /^[a-z][a-z0-9+.-]*:/i.test(clean)) return null;
  const decoded = clean.replace(/^\.\//, '').replace(/^\//, '');
  const parts = decoded.split('/');
  if (parts.some(part => part === '..' || part === '.' || part === '')) return { unsafe: true };
  return parts.join('/');
}

function checkBalancedCss(content) {
  let depth = 0;
  for (const char of content) {
    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export function validateWebProject(files) {
  const source = validateFiles(files);
  const paths = [...source.keys()];
  const find = suffix => paths.find(path => path === suffix || path.endsWith('/' + suffix));
  const htmlPath = find('index.html');
  const html = htmlPath ? source.get(htmlPath) : '';
  const checks = [];
  const issues = [];
  const add = (name, passed, details, severity = 'error') => {
    checks.push({ name, status: passed ? 'passed' : severity === 'warning' ? 'warning' : 'failed', details });
    if (!passed) issues.push({ check: name, severity, message: details });
  };

  add('HTML entry point', Boolean(htmlPath), htmlPath ? 'Found ' + htmlPath : 'Add an index.html file.');
  if (!htmlPath) {
    return { status: 'failed', checks, issues, summary: 'The project has no HTML entry point.', testedFiles: paths.length };
  }

  const hasTitle = /<title(?:\\s[^>]*)?>[\\s\\S]*?<\\/title>/i.test(html);
  const hasViewport = /<meta\\s+[^>]*name\\s*=\\s*["']viewport["']/i.test(html);
  const hasLandmark = /<(main|header|nav|footer)\\b/i.test(html);
  add('Document title', hasTitle, hasTitle ? 'A page title is present.' : 'Add a descriptive <title> element.', 'warning');
  add('Responsive viewport', hasViewport, hasViewport ? 'Viewport metadata is present.' : 'Add a responsive viewport meta tag.', 'warning');
  add('Semantic page landmark', hasLandmark, hasLandmark ? 'A semantic page landmark is present.' : 'Add a main, header, nav or footer landmark.', 'warning');

  const cssPaths = paths.filter(path => path.endsWith('.css'));
  add('Local stylesheet', cssPaths.length > 0, cssPaths.length ? 'Found ' + cssPaths.length + ' CSS file(s).' : 'Add a local CSS stylesheet.');
  const refs = [];
  for (const match of html.matchAll(/(?:src|href)\\s*=\\s*["']([^"']+)["']/gi)) refs.push(match[1]);
  const missing = [];
  const unsafe = [];
  for (const reference of refs) {
    const local = normalizeLocalReference(reference);
    if (!local) continue;
    if (local.unsafe) { unsafe.push(reference); continue; }
    if (!source.has(local) && !local.endsWith('/')) missing.push(reference);
  }
  add('Local asset references', missing.length === 0 && unsafe.length === 0,
    unsafe.length ? 'Unsafe relative asset reference(s): ' + unsafe.slice(0, 5).join(', ') :
      missing.length ? 'Missing local asset(s): ' + missing.slice(0, 8).join(', ') : 'All referenced local assets were found.');

  const scriptFiles = paths.filter(path => /\\.js$/i.test(path));
  const syntaxErrors = [];
  for (const path of scriptFiles) {
    try { new vm.Script(source.get(path), { filename: path }); }
    catch (error) { syntaxErrors.push(path + ': ' + String(error.message).slice(0, 180)); }
  }
  add('JavaScript syntax', syntaxErrors.length === 0,
    syntaxErrors.length ? syntaxErrors.join(' | ') : scriptFiles.length ? 'Classic JavaScript files parsed without syntax errors.' : 'No standalone JavaScript files to parse.',
    scriptFiles.length ? 'error' : 'warning');

  const cssErrors = cssPaths.filter(path => !checkBalancedCss(source.get(path)));
  add('CSS block structure', cssErrors.length === 0,
    cssErrors.length ? 'Unbalanced CSS braces in: ' + cssErrors.join(', ') : cssPaths.length ? 'CSS braces are balanced.' : 'No CSS files to inspect.',
    cssPaths.length ? 'error' : 'warning');

  const failed = checks.some(check => check.status === 'failed');
  const warnings = checks.some(check => check.status === 'warning');
  return {
    status: failed ? 'failed' : warnings ? 'passed_with_warnings' : 'passed',
    summary: failed ? 'The project has issues that should be fixed before release.' :
      warnings ? 'Core checks passed, but review the recommendations before release.' :
        'All available static web checks passed.',
    checks,
    issues,
    testedFiles: paths.length,
    totalCharacters: [...source.values()].reduce((sum, content) => sum + content.length, 0)
  };
}
