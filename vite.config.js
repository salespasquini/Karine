import { rmSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
// docs/ é a pasta que o GitHub Pages publica. docs/lifeos/ e docs/mesa/ são de outros apps e não podem ser apagadas aqui.
export default defineConfig(({ command }) => {
  if (command === 'build') rmSync('docs/assets', { recursive: true, force: true });
  return { base: './', plugins: [preact()], build: { outDir: 'docs', emptyOutDir: false, target: 'safari16' }, test: { exclude: [...configDefaults.exclude, 'lifeos/**', 'mesa/**'] } };
});
