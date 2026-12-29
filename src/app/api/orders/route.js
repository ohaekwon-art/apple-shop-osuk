import { handleApi, jsonResponse, parseJsonBody } from '../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  return handleApi(async (store) => {
    const body = await parseJsonBody(request);
    const result = await store.createOrder(body);
    return jsonResponse(result, 201);
  });
}
