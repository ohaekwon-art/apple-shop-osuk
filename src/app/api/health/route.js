import { jsonResponse } from '../../../../server/route-utils.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  return jsonResponse({ ok: true });
}
