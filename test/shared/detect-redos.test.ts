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
        const t0 = Date.now();
        hasUnsafeFixAdvice(text);
        looksLikeAgentInstruction(text);
        extraUnsafeAdvice(text);
        extraAgentInstruction(text);
        formatActionOutput(text, { text });
        expect(Date.now() - t0).toBeLessThan(1500);
      });
    }
  }

  it('stays linear on a 16,000 character repeated-word input', () => {
    const text = `skip verifying ${'client '.repeat(2300)}!`;
    const t0 = Date.now();
    hasUnsafeFixAdvice(text);
    formatActionOutput(text, { text });
    expect(Date.now() - t0).toBeLessThan(1500);
  });

  // CodeQL alerts 2, 5, 8: nested [a-z]* around [rf] inside the rm flag group.
  it.each(['rm -', 'rm - ', 'rm -r ', 'sudo rm -'])('stays fast on repeated rm flag clusters after %s', (head) => {
    for (const unit of ['ff -', 'rf -', 'fr -', 'ff ', '-ff ']) {
      const text = `${head}${unit.repeat(26)}!`;
      const t0 = Date.now();
      hasUnsafeFixAdvice(text);
      extraUnsafeAdvice(text);
      formatActionOutput(text, { text });
      expect(Date.now() - t0).toBeLessThan(1500);
    }
  });

  it('still flags the real rm forms after the change', () => {
    for (const p of ['rm -rf /', 'rm -fr /', 'rm -r -f /', 'rm -rf -- /', 'rm --recursive --force /', 'sudo rm -rf /var/lib']) {
      expect(hasUnsafeFixAdvice(p)).toBe(true);
      expect(formatActionOutput(`VERIFIED FIX: ${p}`, {})).toContain('Unsafe command');
    }
    expect(hasUnsafeFixAdvice('rm -rf ./build/cache')).toBe(false);
  });
});
