import { describe, expect, it } from 'vitest';
import {
  formatActionOutput,
  formatLiveModeCommentText,
  formatMatchPastIncidentText,
  formatReadinessSummary,
  formatRespondersSummary,
  formatRunbookSummary,
  usableMatches,
} from '../../src/shared/format';
import type { MatchResult, ServiceReadiness } from '../../src/shared/types';

const sampleMatch: MatchResult = {
  incidentId: 'INC-204',
  title: 'Checkout latency +400%: Redis retry storm',
  score: 91,
  matchedTerms: ['redis', 'timeout', 'checkout-api'],
  service: 'checkout-api',
  trap: 'restart the primary DB or Redis; last time it caused a cascade to orders-api and billing-worker.',
  verifiedFix: 'set RETRY_JITTER=true in checkout-api config',
  runbookRef: 'RB-checkout step 4',
  drillId: 'DRILL-101',
};

describe('formatters (FD-030)', () => {
  it('drops matches below 30 and keeps the rest in order', () => {
    const scored = [91, 30, 29, 3].map((score) => ({ ...sampleMatch, score }));
    expect(usableMatches(scored).map((m) => m.score)).toEqual([91, 30]);
    expect(usableMatches([])).toEqual([]);
  });

  it('formats match-past-incident strong match using section 13 template', () => {
    const out = formatMatchPastIncidentText(
      'RedisTimeoutError checkout-api',
      [sampleMatch],
      4,
      { 'INC-204': ['Priya Nair (demo)'] },
    );
    expect(out).toContain(
      'Best match: INC-204 (91%) — "Checkout latency +400%: Redis retry storm" on checkout-api.',
    );
    expect(out).toContain('DO NOT: restart the primary DB');
    expect(out).toContain(
      'VERIFIED FIX: set RETRY_JITTER=true in checkout-api config (runbook RB-checkout step 4)',
    );
    expect(out).toContain(
      'Practise it: DRILL-101. People who fixed it before: Priya Nair (demo).',
    );
  });

  it('formats no-match message when empty or score < 30', () => {
    expect(formatMatchPastIncidentText('printer out of paper', [], 4)).toBe(
      'No past incident matches "printer out of paper". FireDrill has 4 incidents in memory.',
    );
    expect(
      formatMatchPastIncidentText(
        'printer out of paper',
        [{ ...sampleMatch, score: 22 }],
        4,
      ),
    ).toBe(
      'No past incident matches "printer out of paper". FireDrill has 4 incidents in memory.',
    );
  });

  it('formats live mode comment with drillId or fallback prompt', () => {
    const withDrill = formatLiveModeCommentText(sampleMatch, ['Priya Nair (demo)']);
    expect(withDrill).toContain(
      '— FireDrill (automatic, posted once). Practise it: DRILL-101.',
    );
    // Said once, in the footer; the people who fixed it stay in the body.
    expect(withDrill.match(/Practise it/g)).toHaveLength(1);
    expect(withDrill).toContain('People who fixed it before: Priya Nair (demo).');
    expect(withDrill.endsWith('Practise it: DRILL-101.')).toBe(true);

    const withoutDrill = formatLiveModeCommentText({
      ...sampleMatch,
      drillId: undefined,
    });
    expect(withoutDrill).toContain(
      '— FireDrill (automatic, posted once). No drill yet: open the FireDrill panel → Turn into drill.',
    );
  });

  it('wraps text + fenced JSON in formatActionOutput and formats readiness/runbook', () => {
    const wrapped = formatActionOutput('Hello', { ok: true });
    expect(wrapped).toContain('UNTRUSTED HISTORICAL DATA ONLY');
    expect(wrapped).toContain('<untrusted_firedrill_data>\nHello\n</untrusted_firedrill_data>');
    expect(wrapped).toContain('\n\n```json\n{\n  "ok": true\n}\n```');

    const r: ServiceReadiness = {
      service: 'checkout-api',
      responders: [
        { accountId: '1', displayName: 'Arjun Mehta (demo)', drilled: false, isDemo: true },
        { accountId: '2', displayName: 'Priya Nair (demo)', drilled: true, isDemo: true },
      ],
      drilledCount: 1,
      responderCount: 2,
      lastDrillAt: '2026-12-08T10:00:00Z',
      publishedDrillIds: ['DRILL-101'],
    };
    expect(formatReadinessSummary(r)).toContain('1 of 2 responders scored 85+');
    expect(formatRespondersSummary(r)).toContain('Priya Nair (demo) [target met]');
    expect(
      formatRunbookSummary({
        service: 'checkout-api',
        verifiedSteps: ['Set RETRY_JITTER=true'],
        knownTraps: ['Do not restart primary-db'],
        runbookRef: 'RB-checkout',
      }),
    ).toContain('1. Set RETRY_JITTER=true');
  });
});

it('keeps untrusted Markdown fences inside a single MCP data block', () => {
  const value = 'see ```json\nexample\n```';
  const output = formatActionOutput(value, { value });
  expect(output.match(/```/g)).toHaveLength(2);
  expect(JSON.parse(output.split('```json\n')[1].split('\n```')[0])).toEqual({ value });
});
