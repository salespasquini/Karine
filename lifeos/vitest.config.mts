import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  // Os testes de integração dividem um banco com limite de duas contas: um arquivo por vez.
  test: { fileParallelism: false, testTimeout: 20000, hookTimeout: 30000 },
});
