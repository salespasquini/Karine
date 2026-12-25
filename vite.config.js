import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// docs/ é a pasta que o GitHub Pages publica
export default defineConfig({ base: './', plugins: [preact()], build: { outDir: 'docs', emptyOutDir: true, target: 'safari16' } });
