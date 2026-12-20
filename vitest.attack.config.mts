import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    include: ['pentest/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
    maxWorkers: 1,
    execArgv: ['--disable-warning=ExperimentalWarning'],
    root: resolve(__dirname, '..'),
  },
});
