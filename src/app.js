import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyPage, callbackPage, finish, pending } from './verify.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

function serveStatic(res, pathname) {
  const rel = decodeURIComponent(pathname);
  if (!/^\/(assets|css|js)\//.test(rel)) return false;
  const target = path.join(publicDir, rel);
  if (!target.startsWith(publicDir) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return false;
  }
  res.writeHead(200, {
    'content-type': TYPES[path.extname(target).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': rel.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache',
    'content-length': fs.statSync(target).size,
    'x-content-type-options': 'nosniff',
  });
  fs.createReadStream(target).pipe(res);
  return true;
}

function notFound(res) {
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('not found');
}

export function createHandler() {
  return (req, res) => {
    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      return notFound(res);
    }
    const pathname = url.pathname;
    const method = req.method || 'GET';

    if (method === 'GET' || method === 'HEAD') {
      if (serveStatic(res, pathname)) return;
    }

    if (method === 'GET' && pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, service: 'borealis-verify' }));
      return;
    }

    if (method === 'GET' && (pathname === '/' || pathname === '/verify')) {
      return verifyPage(res);
    }

    if (method === 'GET' && pathname === '/verify/callback') {
      return callbackPage(res);
    }

    if (method === 'POST' && pathname === '/verify/finish') {
      return finish(req, res);
    }

    if (method === 'GET' && pathname === '/verify/pending') {
      return pending(req, res);
    }

    notFound(res);
  };
}
