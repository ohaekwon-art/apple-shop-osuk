import { CATEGORY_EXPANSION_TEMPLATES } from '../../../../../server/seed.mjs';
import { handleApi, jsonResponse, requireAdmin } from '../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const snapshot = await store.getAdminSnapshot();
    return jsonResponse({
      ...snapshot,
      categoryTemplates: CATEGORY_EXPANSION_TEMPLATES,
    });
  });
}
