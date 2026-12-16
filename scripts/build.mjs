import esbuild from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const publicDir = path.join(rootDir, 'public');

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

export async function buildFrontend({ watch = false } = {}) {
  await fs.rm(distDir, { recursive: true, force: true });
  await fs.mkdir(path.join(distDir, 'assets'), { recursive: true });

  // Copy public/ static assets (apple illustrations, etc.)
  try {
    await copyDir(publicDir, distDir);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  // Generate clean dist/index.html pointing to bundled assets
  const html = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>반딧불 숲속농장 | 청정 무주 산지 직송 사과</title>
    <link rel="stylesheet" href="/assets/main.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/main.js"></script>
  </body>
</html>
`;
  await fs.writeFile(path.join(distDir, 'index.html'), html, 'utf8');

  const options = {
    entryPoints: [path.join(rootDir, 'src', 'main.jsx')],
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    sourcemap: true,
    minify: !watch,
    outdir: path.join(distDir, 'assets'),
    loader: {
      '.svg': 'dataurl',
      '.png': 'dataurl',
      '.jpg': 'dataurl',
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production'),
    },
  };

  if (watch) {
    const ctx = await esbuild.context(options);
    await ctx.watch();
    return ctx;
  }

  await esbuild.build(options);
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const isWatch = process.argv.includes('--watch');
  await buildFrontend({ watch: isWatch });
  if (!isWatch) {
    console.log('Frontend built to dist/ successfully.');
  }
}
