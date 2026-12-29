import { handleApi, jsonResponse, parseJsonBody, requireAdmin } from '../../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const { id } = await context.params;
    const body = await parseJsonBody(request);
    const product = await store.updateProduct(decodeURIComponent(id), body);
    return jsonResponse({ product });
  });
}

export async function DELETE(request, context) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const { id } = await context.params;
    const removed = await store.deleteProduct(decodeURIComponent(id));
    return jsonResponse({ removed });
  });
}
