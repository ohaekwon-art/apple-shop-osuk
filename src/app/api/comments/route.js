import { handleApi, jsonResponse, parseJsonBody } from '../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  return handleApi(async (store) => {
    const body = await parseJsonBody(request);
    const comment = await store.createComment(body, { isOwner: false });
    return jsonResponse({ comment }, 201);
  });
}
