import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequestHandler } from './app.mjs';
import { JsonStore } from './storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';

const store = new JsonStore(dataDir);
await store.init();

const handler = createRequestHandler({ store, publicDir, distDir });
const server = http.createServer(handler);

server.listen(port, host, () => {
  console.log(`apple-shop-osuk API/Web server listening at http://${host}:${port}`);
});
