const { createHash } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { rm } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { listPackage } = require('@electron/asar');
const { version } = require('electron/package.json');

const required = [
  'package.json',
  'main.js',
  'preload.cjs',
  'icon.png',
  'THREE-LICENSE.txt',
  'ui/index.html',
];

// An optional local mirror contains the *original* Electron x64 release ZIPs.
// Verify them against the locked npm package before handing them to the builder.
async function config() {
  const cache = process.env.PET_ELECTRON_DIST;
  let electronDist;
  if (cache) {
    const platform = process.argv.includes('--win') ? 'win32' : 'linux';
    const name = `electron-v${version}-${platform}-x64.zip`;
    electronDist = resolve(cache, name);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(electronDist)) hash.update(chunk);
    if (hash.digest('hex') !== require('electron/checksums.json')[name]) {
      throw new Error(`Electron checksum mismatch: ${name}`);
    }
  }
  return {
    appId: 'local.orange-cat.pet',
    productName: 'Orange Cat',
    directories: { app: 'dist/pet', output: 'release/pet' },
    electronVersion: version,
    electronDist,
    // Vite and esbuild already bundle all runtime dependencies. Avoid pulling Lab dependencies from the repository root.
    beforeBuild: async () => false,
    asar: true,
    files: [...required, 'ui/assets/*.{js,css,png,svg,webp}'],
    artifactName: 'OrangeCat-${version}-${os}-${arch}.${ext}',
    win: { target: 'zip', signExecutable: false, icon: 'src/pet/icon.png' },
    linux: { target: 'dir', executableName: 'orange-cat-pet' },
    async afterPack({ appOutDir }) {
      const resources = join(appOutDir, 'resources');
      // electron-builder leaves the stock demo in place for custom ZIPs.
      await rm(join(resources, 'default_app.asar'), { force: true });
      const files = listPackage(join(resources, 'app.asar')).map((path) =>
        path.replaceAll('\\', '/').replace(/^\//, ''),
      );
      const allowed = new Set([...required, 'ui', 'ui/assets']);
      for (const file of files) {
        if (!allowed.has(file) && !/^ui\/assets\/[^/]+\.(js|css|png|svg|webp)$/.test(file)) {
          throw new Error(`Unexpected desktop pet file: ${file}`);
        }
      }
      if (
        !required.every((file) => files.includes(file)) ||
        !files.some((file) => file.endsWith('.js') && file.startsWith('ui/assets/'))
      ) {
        throw new Error('Incomplete desktop pet archive');
      }
      console.log('Verified pet app.asar', files);
    },
  };
}

module.exports = config;
