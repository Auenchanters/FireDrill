/**
 * Pure layered layout for the War Room Service Blast Map.
 * Guarantees every node box stays inside the SVG viewBox with at least MIN_GAP
 * pixels of horizontal clearance from its neighbours in the same layer.
 *
 * Pure module — no DOM, no React — unit-tested from `test/warroom/blast-map.test.ts`.
 */

export const BOX_W = 124;
export const BOX_H = 36;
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

  // BFS from primaryService along dependsOn edges -> layer 0 = primary, layer 1 = direct deps, etc.
  if (byName.has(primaryService)) {
    layerMap.set(primaryService, 0);
    const queue: string[] = [primaryService];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currLayer = layerMap.get(curr)!;
      const svc = byName.get(curr);
      if (!svc) continue;
      for (const dep of svc.dependsOn) {
        if (byName.has(dep) && !layerMap.has(dep)) {
          layerMap.set(dep, currLayer + 1);
          queue.push(dep);
        }
      }
    }
  }

  // Remaining services (e.g., sibling consumers that depend on a layer-1 dependency like primary-db)
  // Place them one layer below the deepest dependency they point to (or layer maxAssigned + 1).
  let maxAssigned = 0;
  for (const v of layerMap.values()) maxAssigned = Math.max(maxAssigned, v);

  for (const svc of services) {
    if (layerMap.has(svc.name)) continue;
    let depLayer = -1;
    for (const dep of svc.dependsOn) {
      const dl = layerMap.get(dep);
      if (dl !== undefined) depLayer = Math.max(depLayer, dl);
    }
    layerMap.set(svc.name, depLayer >= 0 ? depLayer + 1 : maxAssigned + 1);
  }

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
