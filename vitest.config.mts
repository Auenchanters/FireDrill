import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // The integration suite runs the real SQL statements on loaded CI machines.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
