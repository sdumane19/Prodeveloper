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

export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(resolveApiUrl(path), {
    ...init,
    // Keep browser cookie behavior unchanged. Native authentication is a separate
    // server/client integration milestone and must not weaken the session cookie.
    credentials: init?.credentials ?? 'same-origin'
  });
}
