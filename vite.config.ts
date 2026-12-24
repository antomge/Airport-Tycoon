import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.{ts,tsx}', 'art/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});
