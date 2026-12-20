import { describe, expect, it } from 'vitest';
import incidents from '../../src/demo/incidents.json';
import { evaluateChangeRisk } from '../../src/shared/changeRisk';
import type { IncidentMemory, ServiceReadiness } from '../../src/shared/types';

const memory = incidents as IncidentMemory[];

const checkoutReadiness: ServiceReadiness = {
  service: 'checkout-api',
  responders: [],
  drilledCount: 2,
  responderCount: 5,
  lastDrillAt: '2026-12-10T00:00:00Z',
  publishedDrillIds: ['DRILL-101'],
};

describe('evaluateChangeRisk (FX-016)', () => {
  it('flags HIGH risk when a planned edit touches redis retry jitter on checkout-api', () => {
    const res = evaluateChangeRisk(
      {
        serviceName: 'checkout-api',
        changedPaths: 'src/redis/client.ts, config/retry.yaml',
        diffSummary: 'reduce redis retry backoff and remove jitter on timeout',
      },
      memory,
      checkoutReadiness,
      true,
    );
    expect(res.riskLevel).toBe('HIGH');
    expect(res.matchedIncidents[0]?.incidentId).toBe('INC-204');
    expect(res.configFlagsInvolved).toContain('RETRY_JITTER');
    expect(res.recommendedDrillIds).toContain('DRILL-101');
    expect(res.isSampleOnly).toBe(true);
  });

  it('returns LOW risk for an unrelated edit on a service with no incident history', () => {
    const res = evaluateChangeRisk(
      {
        serviceName: 'docs-site',
        changedPaths: 'docs/typo.md',
        diffSummary: 'Fix spelling typo in onboarding paragraph',
      },
      memory,
      {
        service: 'docs-site',
        responders: [],
        drilledCount: 0,
        responderCount: 0,
        lastDrillAt: null,
        publishedDrillIds: [],
      },
      false,
    );
    expect(res.riskLevel).toBe('LOW');
    expect(res.matchedIncidents).toEqual([]);
    expect(res.knownTraps).toEqual([]);
  });

  it('returns MEDIUM when readiness is below 85% with a published drill even without a strong diff match', () => {
    const res = evaluateChangeRisk(
      {
        serviceName: 'checkout-api',
        changedPaths: 'src/logging/banner.ts',
        diffSummary: 'Adjust startup log message wording',
      },
      [],
      checkoutReadiness,
      false,
    );
    expect(res.riskLevel).toBe('MEDIUM');
  });
});
