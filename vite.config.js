import { rmSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
// docs/ é a pasta que o GitHub Pages publica. docs/closet/ pertence ao app Alinho (pasta closet/) e não pode ser apagada aqui.
export default defineConfig(({ command }) => {
  if (command === 'build') rmSync('docs/assets', { recursive: true, force: true });
  return { base: './', plugins: [preact()], build: { outDir: 'docs', emptyOutDir: false, target: 'safari16' }, test: { exclude: [...configDefaults.exclude, 'closet/**', 'lifeos/**', 'mesa/**'] } };
});
