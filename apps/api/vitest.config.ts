import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC ให้ decorator metadata ที่ Nest DI ต้องใช้
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: { include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'], testTimeout: 20_000 },
});
