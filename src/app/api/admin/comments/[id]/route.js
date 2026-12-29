import { handleApi, jsonResponse, requireAdmin } from '../../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function DELETE(request, context) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const { id } = await context.params;
    const removed = await store.deleteComment(decodeURIComponent(id));
    return jsonResponse({ removed });
  });
}
