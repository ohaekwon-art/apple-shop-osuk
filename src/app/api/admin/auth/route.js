import { handleApi, jsonResponse, parseJsonBody } from '../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  return handleApi(async (store) => {
    const body = await parseJsonBody(request);
    const ok = await store.verifySellerPin(body?.pin);
    if (!ok) {
      return jsonResponse({ error: '판매자 PIN 번호가 올바르지 않습니다.' }, 401);
    }
    return jsonResponse({ ok: true });
  });
}
