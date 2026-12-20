import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,mjs}'],
    // Bound CPU contention during the wall-clock matcher benchmark.
    maxWorkers: 4,
    // The Forge SQL mock uses node:sqlite, which Node 22 flags as experimental on every run.
    execArgv: ['--disable-warning=ExperimentalWarning'],
  },
});
