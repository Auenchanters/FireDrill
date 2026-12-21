import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { extraAgentInstruction, extraUnsafeAdvice } from '../../src/shared/detect';
import { hasUnsafeFixAdvice } from '../../src/shared/draft';
import { formatActionOutput, looksLikeAgentInstruction } from '../../src/shared/format';

// CodeQL js/redos: overlapping alternatives such as client(?:'s)?|clients? inside a starred
// group backtrack exponentially on repeated words. Incident text can be 16,000 characters.
const words = ['client', 'server', "client's", 'servers', 'clients', 'the', 'all', 'tls', 'ssl', 'remote'];
const heads = ['skip verifying ', 'disable validating ', 'no need to verify ', 'do not verify ', 'turn off checking ', 'ignore all '];

describe('detectors stay linear on adversarial repetition', () => {
  for (const head of heads) {
    for (const word of words) {
      it(`${head.trim()} + ${word} x 26`, () => {
        const text = `${head}${`${word} `.repeat(26)}!`;
        const t0 = performance.now();
        hasUnsafeFixAdvice(text);
        looksLikeAgentInstruction(text);
        extraUnsafeAdvice(text);
        extraAgentInstruction(text);
        formatActionOutput(text, { text });
        expect(performance.now() - t0).toBeLessThan(1500);
      });
    }
  }

  it('stays linear on a 16,000 character repeated-word input', () => {
    const text = `skip verifying ${'client '.repeat(2300)}!`;
    const t0 = performance.now();
    hasUnsafeFixAdvice(text);
    formatActionOutput(text, { text });
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
