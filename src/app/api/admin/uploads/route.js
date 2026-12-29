import { handleApi, jsonResponse, parseJsonBody, requireAdmin } from '../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const body = await parseJsonBody(request);
    const urlPath = await store.saveUpload(body);
    return jsonResponse({ url: urlPath }, 201);
  });
}
