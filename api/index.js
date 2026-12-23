import { createApiApp } from '../lib/apiApp.js';

const app = createApiApp();

export default function handler(req, res) {
  const rawUrl = req.url || '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const vpath = parsed.searchParams.get('__vpath');

  if (vpath !== null) {
    parsed.searchParams.delete('__vpath');
    const cleanPath = vpath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
  } else if (!parsed.pathname.startsWith('/api')) {
    const qs = parsed.searchParams.toString();
    const cleanPath = parsed.pathname.replace(/^\/+/, '');
    req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
  }

  return app(req, res);
}
