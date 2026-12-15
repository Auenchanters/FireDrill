import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,mjs}'],
    // The Forge SQL mock uses node:sqlite, which Node 22 flags as experimental on every run.
    execArgv: ['--disable-warning=ExperimentalWarning'],
  },
});
