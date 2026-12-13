import { build } from 'esbuild';
import { build as buildUi } from 'vite';
import vue from '@vitejs/plugin-vue';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const metadata = JSON.parse(await readFile('package.json', 'utf8'));

// Only this standalone application directory is passed to electron-builder.
// Regenerate it in full so stale bundles and any previous assets are excluded.
const output = 'dist/pet';
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const [entry, filename, format] of [
  ['main', 'main.js', 'esm'],
  ['preload', 'preload.cjs', 'cjs'],
]) {
  await build({
    entryPoints: [`src/pet/${entry}.ts`],
    outfile: `${output}/${filename}`,
    bundle: true,
    platform: 'node',
    target: 'node24',
    format,
    external: ['electron', 'node:*'],
    logLevel: 'info',
  });
}

await buildUi({
  configFile: false,
  root: 'src/pet',
  base: './',
  publicDir: false,
  plugins: [vue()],
  build: { outDir: '../../dist/pet/ui', emptyOutDir: true },
});
await copyFile('src/pet/icon.png', `${output}/icon.png`);
await copyFile('node_modules/three/LICENSE', `${output}/THREE-LICENSE.txt`);
// Cross-packaging from Cloud must include the target's native binary, not the host's.
const target = process.argv.includes('--win')
  ? 'win32_x64'
  : process.argv.includes('--linux')
    ? 'linux_x64'
    : `${process.platform}_${process.arch}`;
await copyFile(`node_modules/koffi/build/koffi/${target}/koffi.node`, `${output}/mouse-ffi.node`);
await copyFile('node_modules/koffi/LICENSE.txt', `${output}/KOFFI-LICENSE.txt`);
const manifest = {
  name: 'orange-cat-pet',
  productName: 'Orange Cat',
  description: '橘猫桌宠 · 陪伴、便签与计时',
  author: metadata.author,
  version: metadata.version,
  private: true,
  type: 'module',
  main: 'main.js',
};
await writeFile(`${output}/package.json`, JSON.stringify(manifest, null, 2) + '\n');
