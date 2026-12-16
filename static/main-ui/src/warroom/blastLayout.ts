/**
 * Pure layered layout for the War Room Service Blast Map.
 * Guarantees every node box stays inside the SVG viewBox with at least MIN_GAP
 * pixels of horizontal clearance from its neighbours in the same layer.
 *
 * Pure module — no DOM, no React — unit-tested from `test/warroom/blast-map.test.ts`.
 */

export const BOX_W = 124;
export const BOX_H = 44;
export const MIN_GAP = 16;
export const PAD_X = 20;
export const MIN_SVG_WIDTH = 460;

export interface BlastServiceInput {
  name: string;
  dependsOn: string[];
}

export interface NodePos {
  name: string;
  layer: number;
  x: number;
  y: number;
}

export interface BlastLayout {
  nodes: NodePos[];
  edges: { from: NodePos; to: NodePos }[];
  width: number;
  height: number;
}

export function computeBlastLayout(
  primaryService: string,
  services: readonly BlastServiceInput[],
): BlastLayout {
  if (services.length === 0) {
    return { nodes: [], edges: [], width: MIN_SVG_WIDTH, height: 190 };
  }

  const byName = new Map(services.map((s) => [s.name, s]));
  const layerMap = new Map<string, number>();

  // Place callers above the services they use. Longest paths keep edges moving
  // down even when a dependency has multiple callers. Break cycles deterministically.
  const visiting = new Set<string>();
  function place(name: string): number {
    const known = layerMap.get(name);
    if (known !== undefined) return known;
    if (visiting.has(name)) return -1;
    visiting.add(name);
    let layer = 0;
    for (const caller of services) {
      if (caller.dependsOn.includes(name)) layer = Math.max(layer, place(caller.name) + 1);
    }
    visiting.delete(name);
    layerMap.set(name, layer);
    return layer;
  }
  if (byName.has(primaryService)) place(primaryService);
  for (const service of services) place(service.name);

  const layers = new Map<number, string[]>();
  for (const svc of services) {
    const l = layerMap.get(svc.name) ?? 0;
    const list = layers.get(l) ?? [];
    list.push(svc.name);
    layers.set(l, list);
  }

  const sortedLayerNums = Array.from(layers.keys()).sort((a, b) => a - b);
  let maxRowLen = 1;
  for (const row of layers.values()) {
    maxRowLen = Math.max(maxRowLen, row.length);
  }

  const requiredWidth =
    maxRowLen * BOX_W + Math.max(0, maxRowLen - 1) * MIN_GAP + PAD_X * 2;
  const width = Math.max(MIN_SVG_WIDTH, requiredWidth);
  const rowGap = 78;
  const topPad = 34;

  const posByName = new Map<string, NodePos>();
  const nodes: NodePos[] = [];

  sortedLayerNums.forEach((layerNum, rowIndex) => {
    const row = layers.get(layerNum)!;
    const y = topPad + rowIndex * rowGap;
    const n = row.length;
    const naturalStep = width / (n + 1);
    const minStep = BOX_W + MIN_GAP;

    row.forEach((name, colIdx) => {
      let x: number;
      if (n === 1) {
        x = Math.round(width / 2);
      } else if (naturalStep >= minStep) {
        x = Math.round(naturalStep * (colIdx + 1));
      } else {
        const leftCenter = PAD_X + BOX_W / 2;
        const rightCenter = width - PAD_X - BOX_W / 2;
        const step = (rightCenter - leftCenter) / (n - 1);
        x = Math.round(leftCenter + step * colIdx);
      }
      const pos: NodePos = { name, layer: rowIndex, x, y };
      posByName.set(name, pos);
      nodes.push(pos);
    });
  });

  const edges: { from: NodePos; to: NodePos }[] = [];
  for (const svc of services) {
    const from = posByName.get(svc.name);
    if (!from) continue;
    for (const dep of svc.dependsOn) {
      const to = posByName.get(dep);
      if (to) edges.push({ from, to });
    }
  }

  const height = Math.max(
    190,
    topPad * 2 + Math.max(0, sortedLayerNums.length - 1) * rowGap + 24,
  );
  return { nodes, edges, width, height };
}
