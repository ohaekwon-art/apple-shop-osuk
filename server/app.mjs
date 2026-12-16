import fs from 'node:fs/promises';
import path from 'node:path';
import { CATEGORY_EXPANSION_TEMPLATES } from './seed.mjs';
import { AppError } from './storage.mjs';

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new AppError('요청 본문이 너무 큽니다.', 413, 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new AppError('올바른 JSON 형식이 아닙니다.', 400, 'INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function serveSafeFile(res, baseDir, relPath) {
  const resolvedBase = path.resolve(baseDir);
  const cleanRel = relPath.replace(/^\/+/, '');
  const targetPath = path.resolve(resolvedBase, cleanRel);

  if (targetPath !== resolvedBase && !targetPath.startsWith(resolvedBase + path.sep)) {
    return false;
  }

  try {
    const stat = await fs.stat(targetPath);
    if (!stat.isFile()) return false;
    const ext = path.extname(targetPath).toLowerCase();
    const contentType = STATIC_MIME[ext] || 'application/octet-stream';
    const content = await fs.readFile(targetPath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
    return true;
  } catch {
    return false;
  }
}

export function createRequestHandler({ store, publicDir, distDir }) {
  return async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const method = (req.method || 'GET').toUpperCase();

      // Uploaded files stored inside project data/uploads
      if (method === 'GET' && pathname.startsWith('/uploads/')) {
        const served = await serveSafeFile(res, store.uploadsDir, pathname.slice('/uploads/'.length));
        if (!served) {
          sendJson(res, 404, { error: '파일을 찾을 수 없습니다.' });
        }
        return;
      }

      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/storefront' && method === 'GET') {
        const storefront = await store.getPublicStorefront();
        sendJson(res, 200, storefront);
        return;
      }

      if (pathname === '/api/orders' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = await store.createOrder(body);
        sendJson(res, 201, result);
        return;
      }

      if (pathname === '/api/orders/lookup' && method === 'GET') {
        const orderNumber = url.searchParams.get('orderNumber') || '';
        const phone = url.searchParams.get('phone') || '';
        const order = await store.lookupOrder({ orderNumber, phone });
        sendJson(res, 200, { order });
        return;
      }

      if (pathname === '/api/comments' && method === 'POST') {
        const body = await readJsonBody(req);
        const comment = await store.createComment(body, { isOwner: false });
        sendJson(res, 201, { comment });
        return;
      }

      if (pathname === '/api/admin/auth' && method === 'POST') {
        const body = await readJsonBody(req);
        const ok = await store.verifySellerPin(body?.pin);
        if (!ok) {
          sendJson(res, 401, { error: '판매자 PIN 번호가 올바르지 않습니다.' });
          return;
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname.startsWith('/api/admin/')) {
        const pin = req.headers['x-seller-pin'];
        const authorized = await store.verifySellerPin(pin);
        if (!authorized) {
          sendJson(res, 401, { error: '판매자 인증이 필요합니다.' });
          return;
        }

        if (pathname === '/api/admin/snapshot' && method === 'GET') {
          const snapshot = await store.getAdminSnapshot();
          sendJson(res, 200, {
            ...snapshot,
            categoryTemplates: CATEGORY_EXPANSION_TEMPLATES,
          });
          return;
        }

        if (pathname === '/api/admin/categories' && method === 'POST') {
          const body = await readJsonBody(req);
          const category = await store.createCategory(body);
          sendJson(res, 201, { category });
          return;
        }

        const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
        if (catMatch && method === 'PATCH') {
          const body = await readJsonBody(req);
          const category = await store.updateCategory(catMatch[1], body);
          sendJson(res, 200, { category });
          return;
        }

        if (pathname === '/api/admin/products' && method === 'POST') {
          const body = await readJsonBody(req);
          const product = await store.createProduct(body);
          sendJson(res, 201, { product });
          return;
        }

        const prodMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
        if (prodMatch && method === 'PATCH') {
          const body = await readJsonBody(req);
          const product = await store.updateProduct(prodMatch[1], body);
          sendJson(res, 200, { product });
          return;
        }
        if (prodMatch && method === 'DELETE') {
          const removed = await store.deleteProduct(prodMatch[1]);
          sendJson(res, 200, { removed });
          return;
        }

        const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
        if (orderMatch && method === 'PATCH') {
          const body = await readJsonBody(req);
          const order = await store.updateOrderStatus(orderMatch[1], body?.status);
          sendJson(res, 200, { order });
          return;
        }

        if (pathname === '/api/admin/settings' && method === 'PATCH') {
          const body = await readJsonBody(req);
          const settings = await store.updateSettings(body);
          sendJson(res, 200, { settings });
          return;
        }

        if (pathname === '/api/admin/story' && method === 'PATCH') {
          const body = await readJsonBody(req);
          const farmStory = await store.updateFarmStory(body);
          sendJson(res, 200, { farmStory });
          return;
        }

        if (pathname === '/api/admin/comments' && method === 'POST') {
          const body = await readJsonBody(req);
          const comment = await store.createComment(body, { isOwner: true });
          sendJson(res, 201, { comment });
          return;
        }

        const cmtMatch = pathname.match(/^\/api\/admin\/comments\/([^/]+)$/);
        if (cmtMatch && method === 'DELETE') {
          const removed = await store.deleteComment(cmtMatch[1]);
          sendJson(res, 200, { removed });
          return;
        }

        if (pathname === '/api/admin/uploads' && method === 'POST') {
          const body = await readJsonBody(req);
          const urlPath = await store.saveUpload(body);
          sendJson(res, 201, { url: urlPath });
          return;
        }

        sendJson(res, 404, { error: '지원하지 않는 관리자 API 경로입니다.' });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API 경로를 찾을 수 없습니다.' });
        return;
      }

      // Production static serving (built dist/ and public/ fallback)
      if (method === 'GET' || method === 'HEAD') {
        if (distDir && (await serveSafeFile(res, distDir, pathname === '/' ? 'index.html' : pathname))) {
          return;
        }
        if (publicDir && (await serveSafeFile(res, publicDir, pathname))) {
          return;
        }
        if (distDir && (await serveSafeFile(res, distDir, 'index.html'))) {
          return;
        }
      }

      sendJson(res, 404, { error: '페이지를 찾을 수 없습니다.' });
    } catch (err) {
      if (err instanceof AppError) {
        sendJson(res, err.statusCode, { error: err.message, code: err.code });
        return;
      }
      console.error('[server error]', err);
      sendJson(res, 500, { error: '서버 내부 오류가 발생했습니다.' });
    }
  };
}
