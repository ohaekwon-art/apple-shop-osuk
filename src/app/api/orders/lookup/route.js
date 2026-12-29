import { handleApi, jsonResponse } from '../../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  return handleApi(async (store) => {
    const url = new URL(request.url);
    const orderNumber = url.searchParams.get('orderNumber') || '';
    const phone = url.searchParams.get('phone') || '';
    const order = await store.lookupOrder({ orderNumber, phone });
    return jsonResponse({ order });
  });
}
