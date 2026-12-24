import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const platform = process.argv[2];
if (!['android', 'ios'].includes(platform)) {
  console.error('Usage: node scripts/mobile-preflight.mjs android|ios');
  process.exit(1);
}

const root = process.cwd();
const required = [
  ['Production web build', resolve(root, 'dist/index.html')],
  ['Web app manifest', resolve(root, 'dist/manifest.webmanifest')],
  ['PROMPTX app icon', resolve(root, 'dist/icons/promptx.svg')],
  ['Native project folder', resolve(root, platform)]
];
const missing = required.filter(([, path]) => !existsSync(path)).map(([name]) => name);
if (missing.length) {
  console.error('Mobile preflight failed. Missing: ' + missing.join(', '));
  if (missing.includes('Native project folder')) {
    console.error('Generate this platform once with npm run cap:add:' + platform + '.');
  }
  process.exit(1);
}

const apiOrigin = process.env.VITE_API_BASE_URL?.trim();
if (!apiOrigin) {
  console.error('VITE_API_BASE_URL is required for a packaged native app. Set it to your deployed HTTPS PROMPTX API origin before building.');
  process.exit(1);
}
let apiUrl;
try {
  apiUrl = new URL(apiOrigin);
} catch {
  console.error('VITE_API_BASE_URL must be an absolute HTTPS URL.');
  process.exit(1);
}
if (apiUrl.protocol !== 'https:' || apiUrl.username || apiUrl.password || apiUrl.pathname !== '/' || apiUrl.search || apiUrl.hash || apiUrl.hostname === 'example.com') {
  console.error('VITE_API_BASE_URL must be a real HTTPS API origin without credentials, path, query or hash.');
  process.exit(1);
}
const builtHtml = readFileSync(resolve(root, 'dist/index.html'), 'utf8');
if (!builtHtml.includes('PROMPTX AI')) {
  console.error('The production build does not look like the PROMPTX web app.');
  process.exit(1);
}
console.log('PROMPTX ' + platform + ' preflight passed. API origin: ' + apiUrl.origin);
console.log('Next: cap sync ' + platform + ' and open the native project in its platform IDE.');
