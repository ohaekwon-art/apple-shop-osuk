import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFrontend } from './build.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const ctx = await buildFrontend({ watch: true });
console.log('Watching frontend changes in src/...');

const apiProc = spawn('node', ['server/index.mjs'], {
  cwd: rootDir,
  stdio: 'inherit',
});

async function shutdown() {
  await ctx?.dispose();
  if (!apiProc.killed) {
    apiProc.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
apiProc.on('exit', async (code) => {
  await ctx?.dispose();
  process.exit(code ?? 0);
});
