import { handleApi, jsonResponse, parseJsonBody, requireAdmin } from '../../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const order = await store.updateOrderStatus(decodeURIComponent(id), body?.status);
    return jsonResponse({ order });
  });
}
