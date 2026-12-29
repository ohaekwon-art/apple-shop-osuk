import { handleApi, jsonResponse } from '../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async (store) => {
    const storefront = await store.getPublicStorefront();
    return jsonResponse(storefront);
  });
}
