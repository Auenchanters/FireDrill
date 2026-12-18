import { describe, expect, it } from 'vitest';
import { validateScenario } from '../../src/shared/validate';
import type { DrillScenario } from '../../src/shared/types';
import drill101Json from '../../src/demo/drills/DRILL-101.json';

function cloneDrill(): DrillScenario {
  return JSON.parse(JSON.stringify(drill101Json)) as DrillScenario;
}

describe('validateScenario (FD-014)', () => {
  it('DRILL-101 passes validation', () => {
    const res = validateScenario(drill101Json);
    expect(res).toEqual({ ok: true, errors: [] });
  });

  it('requires status and createdBy before persisting a scenario', () => {
    for (const key of ['status', 'createdBy'] as const) {
      const d = cloneDrill() as Partial<DrillScenario>;
      delete d[key];
      expect(validateScenario(d).ok).toBe(false);
    }
  });

  it('rule 1 fail: rejects non-object or missing required fields', () => {
    expect(validateScenario(null).ok).toBe(false);
    const d = cloneDrill() as unknown as Record<string, unknown>;
    delete d.title;
    delete d.alert;
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  // Rule 2: drillId format
  it('rule 2 pass: keeps accepting IDs after DRILL-9999 (audit 15 Dec)', () => {
    const d = cloneDrill();
    d.drillId = 'DRILL-10000';
    expect(validateScenario(d).ok).toBe(true);
    d.drillId = 'DRILL-12345678901';
    expect(validateScenario(d).errors.some((e) => e.includes('3 to 10 digits'))).toBe(true);
  });

  it('rule 2 pass: accepts 3 or 4 digit DRILL-### id', () => {
    const d = cloneDrill();
    d.drillId = 'DRILL-1042';
    expect(validateScenario(d).ok).toBe(true);
  });

  it('rule 2 fail: rejects malformed drillId', () => {
    const d = cloneDrill();
    d.drillId = 'DRILL-12';
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('drillId'))).toBe(true);
  });

  // Rule 3: 2-6 nodes and startNodeId exists
  it('rule 3 pass: accepts 2-node minimal drill', () => {
    const d = cloneDrill();
    d.nodes = {
      n1: {
        nodeId: 'n1',
        prompt: 'First check?',
        choices: [
          {
            id: 'c1',
            label: 'Check logs',
            outcomeType: 'diagnostic',
            timeCostMinutes: 2,
            clueOrBlastMessage: 'Logs show RedisTimeoutError spiking.',
            affectedServices: [],
            nextNodeId: 'n2',
          },
          {
            id: 'c2',
            label: 'Restart DB',
            outcomeType: 'cascade_trap',
            timeCostMinutes: 15,
            clueOrBlastMessage: 'DB restarted and orders dropped.',
            affectedServices: ['primary-db'],
            nextNodeId: 'n2',
          },
        ],
      },
      n2: {
        ...d.nodes.n3,
        nodeId: 'n2',
        choices: d.nodes.n3.choices.map((c) => ({
          ...c,
          nextNodeId: c.nextNodeId === null ? null : 'n2',
        })),
      },
    };
    expect(validateScenario(d)).toEqual({ ok: true, errors: [] });
  });

  it('rule 3 fail: rejects fewer than 2 nodes or missing startNodeId', () => {
    const d = cloneDrill();
    d.nodes = { n1: d.nodes.n1 };
    d.startNodeId = 'n99';
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('between 2 and 6 nodes'))).toBe(true);

    // Upper bound: 7 nodes.
    const big = cloneDrill();
    for (let i = 4; i <= 7; i++) big.nodes[`n${i}`] = { ...big.nodes.n3 };
    expect(validateScenario(big).errors.some((e) => e.includes('between 2 and 6 nodes (found 7)'))).toBe(true);
    expect(res.errors.some((e) => e.includes("startNodeId 'n99'"))).toBe(true);
  });

  // Rule 4: 2-4 choices per node, unique choice ids
  it('rule 4 pass: accepts 2 to 4 unique choices per node', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 4 fail: rejects duplicate choice ids or <2 / >4 choices', () => {
    const d = cloneDrill();
    d.nodes.n2.choices = [d.nodes.n2.choices[0]]; // only 1 choice
    d.nodes.n3.choices[0].id = d.nodes.n1.choices[0].id; // duplicate id
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('between 2 and 4 choices'))).toBe(true);

    // Upper bound: 5 choices on one node.
    const wide = cloneDrill();
    const extra = { ...wide.nodes.n1.choices[0], id: 'c1z' };
    wide.nodes.n1.choices = [...wide.nodes.n1.choices, extra].slice(0, 5);
    while (wide.nodes.n1.choices.length < 5) wide.nodes.n1.choices.push({ ...extra, id: `c1z${wide.nodes.n1.choices.length}` });
    expect(validateScenario(wide).errors.some((e) => e.includes('between 2 and 4 choices (found 5)'))).toBe(true);
    expect(res.errors.some((e) => e.includes('duplicate choice id'))).toBe(true);
  });

  // Rule 5: nextNodeId rules
  it('rule 5 pass: only root_fix has nextNodeId null', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 5 fail: rejects unknown nextNodeId, null on diagnostic, and non-null on root_fix', () => {
    const d = cloneDrill();
    d.nodes.n2.choices[0].nextNodeId = 'n9';
    d.nodes.n1.choices[0].nextNodeId = null;
    d.nodes.n3.choices[0].nextNodeId = 'n3';
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("nextNodeId 'n9' does not exist"))).toBe(true);
    expect(res.errors.some((e) => e.includes('only root_fix may have nextNodeId null'))).toBe(true);
    expect(res.errors.some((e) => e.includes('root_fix must have nextNodeId null'))).toBe(true);
  });

  // Rule 6: at least one reachable root_fix
  it('rule 6 pass: scenario with reachable root_fix passes', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 6 fail: rejects scenario with no root_fix', () => {
    const d = cloneDrill();
    d.nodes.n3.choices[0].outcomeType = 'diagnostic';
    d.nodes.n3.choices[0].nextNodeId = 'n3';
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('root_fix'))).toBe(true);
  });

  // Rule 7: every node reachable from start
  it('rule 7 pass: all nodes reachable from startNodeId pass', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 7 fail: rejects unreachable node', () => {
    const d = cloneDrill();
    d.nodes.n5 = {
      nodeId: 'n5',
      prompt: 'Orphaned node?',
      choices: [
        {
          id: 'c4a',
          label: 'Fix from orphan',
          outcomeType: 'root_fix',
          timeCostMinutes: 2,
          clueOrBlastMessage: 'Resolved from unreachable node.',
          affectedServices: [],
          nextNodeId: null,
        },
        {
          id: 'c4b',
          label: 'Check orphan',
          outcomeType: 'diagnostic',
          timeCostMinutes: 2,
          clueOrBlastMessage: 'Still stuck inside the orphan node.',
          affectedServices: [],
          nextNodeId: 'n5',
        },
      ],
    };
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("Node 'n5' is unreachable"))).toBe(true);
  });

  // Rule 8: every node can reach root_fix (no dead-end traps)
  it('rule 8 pass: every node has a path to root_fix', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 8 fail: rejects node that loops forever without reaching root_fix', () => {
    const d = cloneDrill();
    d.nodes.n5 = {
      nodeId: 'n5',
      prompt: 'Dead-end loop?',
      choices: [
        {
          id: 'c4a',
          label: 'Loop A',
          outcomeType: 'diagnostic',
          timeCostMinutes: 2,
          clueOrBlastMessage: 'Nothing changes in dead-end loop A.',
          affectedServices: [],
          nextNodeId: 'n5',
        },
        {
          id: 'c4b',
          label: 'Loop B',
          outcomeType: 'cascade_trap',
          timeCostMinutes: 12,
          clueOrBlastMessage: 'Trap in dead-end loop.',
          affectedServices: ['redis-cache'],
          nextNodeId: 'n5',
        },
      ],
    };
    d.nodes.n1.choices[2].nextNodeId = 'n5'; // n5 is reachable, but cannot escape
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("Node 'n5' cannot reach any root_fix"))).toBe(true);
  });

  // Rule 9: time costs
  it('rule 9 pass: accepts boundary time costs (1, 5, 10, 20)', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].timeCostMinutes = 1;
    d.nodes.n1.choices[2].timeCostMinutes = 5;
    d.nodes.n1.choices[1].timeCostMinutes = 10;
    d.nodes.n2.choices[1].timeCostMinutes = 20;
    d.nodes.n3.choices[0].timeCostMinutes = 5;
    expect(validateScenario(d).ok).toBe(true);
  });

  it('rule 9 fail: rejects out-of-range time costs for diagnostic, trap, root_fix', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].timeCostMinutes = 6; // diagnostic > 5
    d.nodes.n1.choices[1].timeCostMinutes = 9; // trap < 10
    d.nodes.n3.choices[0].timeCostMinutes = 0; // root_fix < 1
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.filter((e) => e.includes('timeCostMinutes'))).toHaveLength(3);
  });

  // Rule 10: cascade_trap affectedServices
  it('rule 10 pass: valid cascade_trap affectedServices pass', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 10 fail: rejects trap with empty affectedServices or unknown service', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[1].affectedServices = [];
    d.nodes.n2.choices[1].affectedServices = ['ghost-service'];
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('at least 1 affected service'))).toBe(true);
    expect(res.errors.some((e) => e.includes("'ghost-service' is not in services"))).toBe(true);
  });

  // Rule 11: diagnostic clue length >= 15
  it('rule 11 pass: diagnostic with 15-character message passes', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].clueOrBlastMessage = '123456789012345';
    expect(validateScenario(d).ok).toBe(true);
  });

  it('rule 11 fail: rejects diagnostic with clue shorter than 15 chars', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].clueOrBlastMessage = 'Too short';
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('at least 15 characters'))).toBe(true);
  });

  // Rule 12: initialDegraded and dependsOn in services
  it('rule 12 pass: valid initialDegraded and dependsOn pass', () => {
    expect(validateScenario(cloneDrill()).ok).toBe(true);
  });

  it('rule 12 fail: rejects unknown initialDegraded or dependsOn service', () => {
    const d = cloneDrill();
    d.initialDegraded.push('unknown-cache');
    d.services[0].dependsOn.push('unknown-queue');
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("initialDegraded service 'unknown-cache'"))).toBe(true);
    expect(res.errors.some((e) => e.includes("dependsOn 'unknown-queue'"))).toBe(true);
  });

  // Rule 13: targetMttrMinutes 5..30
  it('rule 13 pass: accepts targetMttrMinutes at boundaries 5 and 30', () => {
    const d1 = cloneDrill();
    d1.targetMttrMinutes = 5;
    expect(validateScenario(d1).ok).toBe(true);
    const d2 = cloneDrill();
    d2.targetMttrMinutes = 30;
    expect(validateScenario(d2).ok).toBe(true);
  });

  it('rule 13 fail: rejects targetMttrMinutes < 5 or > 30', () => {
    const d1 = cloneDrill();
    d1.targetMttrMinutes = 4;
    expect(validateScenario(d1).ok).toBe(false);
    const d2 = cloneDrill();
    d2.targetMttrMinutes = 31;
    expect(validateScenario(d2).ok).toBe(false);
  });

  // Rule 14: max character lengths
  it('rule 14 pass: accepts boundary lengths (90, 240, 280)', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].label = 'a'.repeat(90);
    d.nodes.n1.prompt = 'b'.repeat(240);
    d.nodes.n1.choices[0].clueOrBlastMessage = 'c'.repeat(280);
    expect(validateScenario(d).ok).toBe(true);
  });

  it('rule 14 fail: rejects label > 90, prompt > 240, message > 280', () => {
    const d = cloneDrill();
    d.nodes.n1.choices[0].label = 'a'.repeat(91);
    d.nodes.n1.prompt = 'b'.repeat(241);
    d.nodes.n1.choices[0].clueOrBlastMessage = 'c'.repeat(281);
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('exceeds 90 characters'))).toBe(true);
    expect(res.errors.some((e) => e.includes('exceeds 240 characters'))).toBe(true);
    expect(res.errors.some((e) => e.includes('exceeds 280 characters'))).toBe(true);
  });
});

// The server now validates on publish (audit 15 Dec), so every shape rule is a gate.
// Each row breaks one field of DRILL-101 and names the message the Library shows.
describe('validateScenario shape messages (audit 15 Dec)', () => {
  type Mutate = (d: Record<string, any>) => void;
  const choice = (d: Record<string, any>) => d.nodes.n1.choices[0];
  const cases: Array<[string, Mutate, string]> = [
    ['invalid timestamp', d => { d.createdAt = 'invalid'; }, 'ISO timestamp'],
    ['fractional minutes', d => { choice(d).timeCostMinutes = 1.5; }, 'whole minutes'],
    ['blank trap feedback', d => { d.nodes.n1.choices[1].clueOrBlastMessage = ''; }, 'explain its outcome'],
    ['wrong service', d => { d.serviceName = 'missing'; }, 'serviceName must'],
    ['no services', d => { d.services = []; }, 'serviceName must'],
    ['duplicate service', d => { d.services.push(d.services[0]); }, 'Duplicate service'],
    ['self-dependency', d => { d.services[0].dependsOn.push(d.services[0].name); }, 'depend on itself'],
    ['unexpected blast', d => { choice(d).affectedServices = ['checkout-api']; }, 'Only traps'],
    ['same labels', d => { choice(d).label = d.nodes.n1.choices[1].label; }, 'duplicate choice labels'],
    ['oversized fix', d => { d.verifiedFixSummary = 'a'.repeat(100_000); }, '8000 characters'],
    ['blank title', (d) => { d.title = '  '; }, "Field 'title' is required"],
    ['target time as text', (d) => { d.targetMttrMinutes = '30'; }, "'targetMttrMinutes' must be a finite number"],
    ['infinite target time', (d) => { d.targetMttrMinutes = Infinity; }, "'targetMttrMinutes' must be a finite number"],
    ['services not a list', (d) => { d.services = {}; }, "Field 'services' must be an array"],
    ['service without dependsOn', (d) => { d.services[0] = { name: 'x' }; }, 'Service at index 0'],
    ['degraded not a list', (d) => { d.initialDegraded = 'checkout-api'; }, "'initialDegraded' must be an array"],
    ['alert missing', (d) => { d.alert = 'down'; }, "Field 'alert' must be an object"],
    ['unknown severity', (d) => { d.alert.severity = 'P1'; }, "'alert.severity' must be"],
    ['alert without time', (d) => { d.alert.time = ''; }, "'alert.time' must be a non-empty string"],
    ['alert without text', (d) => { delete d.alert.text; }, "'alert.text' must be a non-empty string"],
    ['runbook not text', (d) => { d.runbookRef = 42; }, "'runbookRef' must be a string"],
    ['unknown status', (d) => { d.status = 'live'; }, "'status' must be 'draft', 'published' or 'retired'"],
    ['unknown author', (d) => { d.createdBy = 'bot'; }, "'createdBy' must be"],
    ['nodes not an object', (d) => { d.nodes = []; }, "Field 'nodes' must be an object"],
    ['node not an object', (d) => { d.nodes.n9 = 'x'; }, "Node 'n9' must be an object"],
    ['node without id', (d) => { d.nodes.n1.nodeId = ''; }, "Node 'n1' must have a non-empty string 'nodeId'"],
    ['node without prompt', (d) => { delete d.nodes.n1.prompt; }, "Node 'n1' must have a non-empty string 'prompt'"],
    ['node without choices', (d) => { d.nodes.n1.choices = null; }, "Node 'n1' must have a 'choices' array"],
    ['choice not an object', (d) => { d.nodes.n1.choices[0] = 7; }, 'Node n1 choice at index 0 must be an object'],
    ['choice without id', (d) => { choice(d).id = ''; }, "choice at index 0 must have a non-empty 'id'"],
    ['choice without label', (d) => { choice(d).label = ''; }, "'label' must be a non-empty string"],
    ['unknown outcome', (d) => { choice(d).outcomeType = 'guess'; }, "'outcomeType' must be"],
    ['time cost as text', (d) => { choice(d).timeCostMinutes = '2'; }, "'timeCostMinutes' must be a finite number"],
    ['clue not text', (d) => { choice(d).clueOrBlastMessage = null; }, "'clueOrBlastMessage' must be a string"],
    ['affected not a list', (d) => { choice(d).affectedServices = 'x'; }, "'affectedServices' must be a string array"],
    ['knowledge flag as text', (d) => { choice(d).consultsKnowledge = 'yes'; }, "'consultsKnowledge' must be a boolean"],
    ['next node as number', (d) => { choice(d).nextNodeId = 2; }, "'nextNodeId' must be a string or null"],
  ];

  it.each(cases)('rejects %s', (_name, mutate, message) => {
    const d = cloneDrill() as unknown as Record<string, any>;
    mutate(d);
    const res = validateScenario(d);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes(message))).toBe(true);
  });

  it('accepts a runbook link and every known status and author', () => {
    for (const status of ['draft', 'published', 'retired'] as const) {
      for (const createdBy of ['demo', 'template', 'human', 'rovo'] as const) {
        const d = cloneDrill();
        Object.assign(d, { status, createdBy, runbookRef: 'https://example.com/runbook' });
        expect(validateScenario(d)).toEqual({ ok: true, errors: [] });
      }
    }
  });
});
