import { describe, expect, it } from 'vitest';
import drill101Json from '../../src/demo/drills/DRILL-101.json';
import drill102Json from '../../src/demo/drills/DRILL-102.json';
import drill103Json from '../../src/demo/drills/DRILL-103.json';
import type { DrillScenario } from '../../src/shared/types';
import {
  BOX_W,
  MIN_GAP,
  MIN_SVG_WIDTH,
  computeBlastLayout,
} from '../../static/main-ui/src/warroom/blastLayout';

const DEMO_DRILLS = [
  drill101Json as DrillScenario,
  drill102Json as DrillScenario,
  drill103Json as DrillScenario,
];

function assertNoOverlap(layout: ReturnType<typeof computeBlastLayout>) {
  const byLayer = new Map<number, typeof layout.nodes>();
  for (const node of layout.nodes) {
    const left = node.x - BOX_W / 2;
    const right = node.x + BOX_W / 2;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(layout.width);
    const list = byLayer.get(node.layer) ?? [];
    list.push(node);
    byLayer.set(node.layer, list);
  }

  for (const row of byLayer.values()) {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i += 1) {
      const prevRight = sorted[i - 1].x + BOX_W / 2;
      const currLeft = sorted[i].x - BOX_W / 2;
      expect(currLeft - prevRight).toBeGreaterThanOrEqual(MIN_GAP);
    }
  }
}

describe('computeBlastLayout', () => {
  it('lays out all three demo drills with zero horizontal node overlap', () => {
    for (const drill of DEMO_DRILLS) {
      const layout = computeBlastLayout(drill.serviceName, drill.services);
      expect(layout.nodes).toHaveLength(drill.services.length);
      assertNoOverlap(layout);
      for (const { from, to } of layout.edges) expect(from.y).toBeLessThan(to.y);
    }
  });

  it('keeps DRILL-101 3-node middle layer comfortably separated inside 460px', () => {
    const drill = DEMO_DRILLS[0];
    const layout = computeBlastLayout(drill.serviceName, drill.services);
    expect(layout.width).toBe(MIN_SVG_WIDTH);
    const middle = layout.nodes
      .filter((n) => n.layer === 1)
      .sort((a, b) => a.x - b.x);
    expect(middle.map((n) => n.name)).toEqual([
      'redis-cache',
      'primary-db',
      'auth-service',
    ]);
    assertNoOverlap(layout);
  });

  it('expands SVG width dynamically when a layer has 4 or 5 services', () => {
    for (const count of [1, 2, 3, 4, 5]) {
      const deps = Array.from({ length: count }, (_, i) => `dep-${i + 1}`);
      const services = [
        { name: 'edge-api', dependsOn: deps },
        ...deps.map((name) => ({ name, dependsOn: [] })),
      ];
      const layout = computeBlastLayout('edge-api', services);
      expect(layout.nodes).toHaveLength(count + 1);
      expect(layout.edges).toHaveLength(count);
      if (count >= 4) {
        expect(layout.width).toBeGreaterThan(MIN_SVG_WIDTH);
      }
      assertNoOverlap(layout);
    }
  });

  it('handles an empty service list cleanly', () => {
    const layout = computeBlastLayout('checkout-api', []);
    expect(layout).toEqual({
      nodes: [],
      edges: [],
      width: MIN_SVG_WIDTH,
      height: 190,
    });
  });
});
