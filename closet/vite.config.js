import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// Publicado junto do Viço, na subpasta /closet/ do GitHub Pages
export default defineConfig({ base: './', plugins: [preact()], worker: { format: 'es' }, optimizeDeps: { exclude: ['onnxruntime-web'] }, build: { outDir: '../docs/closet', emptyOutDir: true, target: 'safari17', chunkSizeWarningLimit: 900 }, test: { include: ['tests/**/*.test.js'], testTimeout: 60000 } });
