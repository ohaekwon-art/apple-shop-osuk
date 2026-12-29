import fs from 'node:fs/promises';
import path from 'node:path';
import { getStore } from '../../../../server/store-instance.mjs';

export const dynamic = 'force-dynamic';

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

export async function GET(_request, context) {
  const { filename } = await context.params;
  const safeName = path.basename(decodeURIComponent(filename || ''));
  if (!safeName || safeName !== filename) {
    return Response.json({ error: '잘못된 파일 경로입니다.' }, { status: 400 });
  }

  const store = await getStore();
  const baseDir = path.resolve(store.uploadsDir);
  const targetPath = path.resolve(baseDir, safeName);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    return Response.json({ error: '접근할 수 없는 경로입니다.' }, { status: 403 });
  }

  try {
    const data = await fs.readFile(targetPath);
    const ext = path.extname(targetPath).toLowerCase();
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return Response.json({ error: '파일을 찾을 수 없습니다.' }, { status: 404 });
  }
}
