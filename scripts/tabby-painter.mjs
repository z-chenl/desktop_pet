import { execFileSync } from 'node:child_process';

import { build } from 'esbuild';
import { relative } from 'node:path';
export async function painter(globalName, revision, extra = '') {
  const result = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      ${extra}
      export { Director } from './src/pet/flat/motion.ts';
      export { paint } from './src/pet/flat/paint.ts';
      export { toyAt } from './src/pet/animation/curves.ts';
    `,
    },
    plugins: revision
      ? [
          {
            name: 'historical-sources',
            setup(ctx) {
              ctx.onLoad({ filter: /\.ts$/ }, ({ path }) => ({
                contents: execFileSync('git', [
                  'show',
                  revision + ':' + relative(process.cwd(), path).replaceAll('\\', '/'),
                ]),
                loader: 'ts',
              }));
            },
          },
        ]
      : [],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    globalName,
  });
  return result.outputFiles[0].text;
}
