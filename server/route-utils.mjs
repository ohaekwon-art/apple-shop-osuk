import { AppError } from './storage.mjs';
import { getStore } from './store-instance.mjs';

export function jsonResponse(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function parseJsonBody(request) {
  try {
    const text = await request.text();
    if (!text) return {};
    return JSON.parse(text);
  } catch {
    throw new AppError('올바른 JSON 형식이 아닙니다.', 400, 'INVALID_JSON');
  }
}

export async function requireAdmin(request, store) {
  const pin = request.headers.get('x-seller-pin');
  const authorized = await store.verifySellerPin(pin);
  if (!authorized) {
    throw new AppError('판매자 인증이 필요합니다.', 401, 'UNAUTHORIZED');
  }
}

export async function handleApi(handler) {
  try {
    const store = await getStore();
    return await handler(store);
  } catch (err) {
    if (err instanceof AppError) {
      return jsonResponse({ error: err.message, code: err.code }, err.statusCode);
    }
    console.error('[api error]', err);
    return jsonResponse({ error: '서버 내부 오류가 발생했습니다.' }, 500);
  }
}
