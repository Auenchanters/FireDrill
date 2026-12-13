import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const { scripts } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const editions = JSON.parse(readFileSync(new URL('editions.json', root), 'utf8'));

describe.each([
  ['judge', 'marketplace', 'forge deploy'],
  ['marketplace', 'judge', 'forge deploy -e production'],
])('deploy:%s (FD-005)', (target, previous, deploy) => {
  it('selects the edition before checking it and stops at any failed step', () => {
    // Inspect the chain only. A test must never invoke a real deployment.
    const steps = scripts[`deploy:${target}`].split(/\s*&&\s*/);
    expect(steps).toEqual([
      `npm run build:${target}`, 'npm test', 'npm run typecheck', 'npm run ui:build', 'forge lint', deploy,
    ]);
  });

  it(`replaces the ${previous} app ID and runtime flag before the test bootstrap`, { timeout: 30_000 }, () => { // Starts four Node processes, slow on a busy machine.
    const cwd = mkdtempSync(join(tmpdir(), 'firedrill-edition-'));
    try {
      for (const file of ['scripts/build-manifest.mjs', 'scripts/ensure-edition.mjs', 'editions.json', 'manifest.template.yml']) {
        cpSync(new URL(file, root), join(cwd, file));
      }
      for (const edition of [previous, target]) {
        const [node, generator, arg] = scripts[`build:${edition}`].split(' ');
        expect([node, generator]).toEqual(['node', 'scripts/build-manifest.mjs']);
        execFileSync(process.execPath, [generator, arg], { cwd });
        execFileSync(process.execPath, ['scripts/ensure-edition.mjs'], { cwd });

        const config = editions[edition];
        const manifest = readFileSync(join(cwd, 'manifest.yml'), 'utf8');
        const flag = readFileSync(join(cwd, 'src/services/edition.generated.ts'), 'utf8');
        expect(manifest).toContain(`id: "${config.appId}"`);
        expect(manifest.includes('read:confluence-content')).toBe(config.isJudgeEdition);
        expect(flag).toContain(`IS_JUDGE_EDITION = ${config.isJudgeEdition};`);
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
