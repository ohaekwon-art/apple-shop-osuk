import { handleApi, jsonResponse, parseJsonBody, requireAdmin } from '../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function PATCH(request) {
  return handleApi(async (store) => {
    await requireAdmin(request, store);
    const body = await parseJsonBody(request);
    const farmStory = await store.updateFarmStory(body);
    return jsonResponse({ farmStory });
  });
}
