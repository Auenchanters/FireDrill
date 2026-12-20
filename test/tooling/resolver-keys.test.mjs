import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function extractMatches(source, regex) {
  return [...new Set([...source.matchAll(regex)].map((m) => m[1]))].sort();
}

describe('UI resolver contract parity', () => {
  const resolversSrc = readFileSync(join(root, 'src/resolvers/index.ts'), 'utf8');
  const apiSrc = readFileSync(join(root, 'static/main-ui/src/lib/api.ts'), 'utf8');
  const previewSrc = readFileSync(join(root, 'static/main-ui/src/lib/localPreview.ts'), 'utf8');

  const definedResolvers = new Set(
    extractMatches(resolversSrc, /resolver\.define\(\s*['"]([A-Za-z0-9_]+)['"]/g),
  );
  const calledResolvers = extractMatches(apiSrc, /callResolver(?:<[\s\S]*?>)?\(\s*['"]([A-Za-z0-9_]+)['"]/g);
  const retryableBlock = apiSrc.match(/RETRYABLE_BOOTSTRAP_RESOLVERS\s*=\s*new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? '';
  const retryableResolvers = extractMatches(retryableBlock, /['"]([A-Za-z0-9_]+)['"]/g);
  const previewCases = new Set(extractMatches(previewSrc, /case\s+['"]([A-Za-z0-9_]+)['"]\s*:/g));

  it('defines every resolver invoked by static/main-ui/src/lib/api.ts', () => {
    expect(calledResolvers.length).toBeGreaterThan(10);
    for (const key of calledResolvers) {
      expect(definedResolvers.has(key), `api.ts calls undefined resolver "${key}"`).toBe(true);
    }
  });

  it('only lists real resolvers in RETRYABLE_BOOTSTRAP_RESOLVERS', () => {
    expect(retryableResolvers.length).toBeGreaterThan(0);
    for (const key of retryableResolvers) {
      expect(definedResolvers.has(key), `RETRYABLE_BOOTSTRAP_RESOLVERS has unknown key "${key}"`).toBe(true);
    }
  });

  it('provides a localPreview handler for every resolver called by the UI', () => {
    for (const key of calledResolvers) {
      expect(previewCases.has(key), `localPreview.ts is missing case "${key}"`).toBe(true);
    }
  });
});
