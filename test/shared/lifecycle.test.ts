import { describe, it, expect } from 'vitest';
import { versions } from '../../src/shared/lifecycle';
import type { DrillScenario } from '../../src/shared/types';
import sample from '../../src/demo/drills/DRILL-101.json';

const first = { ...sample, createdBy: 'template', drillId: 'DRILL-999' } as DrillScenario;
const next = { ...first, drillId: 'DRILL-1000', serviceName: 'renamed' };
const pending = { ...next, status: 'draft' as const };

describe('publication history', () => {
  it('does not replace live advice while a newer draft awaits review', () => {
    expect(versions([pending, first])).toEqual([first, pending]);
  });

  it('orders numeric IDs and isolates real, sample-derived and built-in records', () => {
    const copy = { ...first, sampleSource: true, drillId: 'DRILL-998' };
    const result = versions([next, first, sample as DrillScenario, copy]);
    expect(result).toEqual([sample, copy, { ...first, status: 'retired', superseded: true }, next]);
    expect(first.status).toBe('published');
  });

  it('prevents revival of old publications and older pending drafts after retirement', () => {
    const older = { ...pending, drillId: 'DRILL-700' };
    const retired = { ...next, status: 'retired' as const };
    expect(versions([older, retired, first]).map(d => d.status)).toEqual(['retired', 'retired', 'retired']);
  });
});
