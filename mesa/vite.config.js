import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// Publicado na subpasta /mesa/ do GitHub Pages
export default defineConfig({ base: './', plugins: [preact()], build: { outDir: '../docs/mesa', emptyOutDir: true, target: 'safari16' }, test: { include: ['tests/**/*.test.js'], exclude: process.env.PILHA ? [] : ['tests/pilha/**'], testTimeout: 60000, fileParallelism: !process.env.PILHA } });
