import { isNativeApp, readMobileToken } from './mobile-session';

const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim() || '';

function resolveApiUrl(path: string): string {
  if (!path.startsWith('/api/')) {
    throw new Error('PROMPTX API requests must use an /api/ path.');
  }
  if (!configuredApiBase) return path;

  let base: URL;
  try {
    base = new URL(configuredApiBase);
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid absolute URL.');
  }

  const localHost = base.hostname === 'localhost' || base.hostname === '127.0.0.1';
  if (base.protocol !== 'https:' && !(localHost && base.protocol === 'http:')) {
    throw new Error('PROMPTX API base URL must use HTTPS (HTTP is allowed only for localhost).');
  }
  if (base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error('VITE_API_BASE_URL must contain only the API origin, without credentials, paths, query or hash.');
  }
  return new URL(path, base.origin).toString();
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const native = isNativeApp();
  const headers = new Headers(init?.headers);
  if (native) {
    const token = await readMobileToken();
    if (token) headers.set('Authorization', 'Bearer ' + token);
  }
  return fetch(resolveApiUrl(path), {
    ...init,
    headers,
    // Browser cookie sessions remain same-origin. Native clients use only their
    // dedicated bearer session and never depend on WebView cookies.
    credentials: native ? 'omit' : (init?.credentials ?? 'same-origin')
  });
}
