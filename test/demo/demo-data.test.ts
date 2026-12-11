// FD-001 / FD-011: the demo content loads as the shared types. The real rules live in validateScenario (FD-014).
import { describe, expect, it } from 'vitest';
import type { DrillScenario, IncidentMemory } from '../../src/shared/types';
import drill101Json from '../../src/demo/drills/DRILL-101.json';
import incidentsJson from '../../src/demo/incidents.json';
import respondersJson from '../../src/demo/responders.json';

const drill = drill101Json as DrillScenario;
const incidents = incidentsJson as IncidentMemory[];

describe('demo data', () => {
  it('DRILL-101 loads as a DrillScenario whose links all resolve', () => {
    expect(drill.drillId).toBe('DRILL-101');
    expect(Object.keys(drill.nodes)).toEqual(['n1', 'n2', 'n3']);
    expect(drill.nodes[drill.startNodeId]).toBeDefined();
    const serviceNames = drill.services.map((s) => s.name);
    for (const node of Object.values(drill.nodes)) {
      for (const c of node.choices) {
        if (c.nextNodeId !== null) expect(drill.nodes[c.nextNodeId], `${c.id} -> ${c.nextNodeId}`).toBeDefined();
        for (const svc of c.affectedServices) expect(serviceNames).toContain(svc);
      }
    }
  });

  it('incidents and responders load', () => {
    expect(incidents.map((i) => i.id)).toEqual(['INC-204', 'INC-188', 'INC-231', 'INC-251']);
    expect(incidents.every((i) => i.isDemo)).toBe(true);
    expect(respondersJson).toHaveLength(6);
  });
});
