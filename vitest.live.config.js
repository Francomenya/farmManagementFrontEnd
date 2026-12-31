import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'node', include: ['tests/live/**/*.test.js'], testTimeout: 20000 },
});
