/**
 * Pure layered layout for the War Room Service Blast Map.
 * Guarantees every node box stays inside the SVG viewBox with at least MIN_GAP
 * pixels of horizontal clearance from its neighbours in the same layer,
 * reduces crossings via barycenter ordering, offsets multi-edge ports, and
 * routes skip-layer edges cleanly outside intermediate boxes.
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

export interface BlastEdge {
  from: NodePos;
  to: NodePos;
  fromX: number;
  toX: number;
  path: string;
  skipsLayer: boolean;
}

export interface BlastLayout {
  nodes: NodePos[];
  edges: BlastEdge[];
  width: number;
  height: number;
}

export interface BlastRadiusInfo {
  service: string;
  downstreamDeps: string[];
  directCallers: string[];
  upstreamCallers: string[];
  impactedCount: number;
  totalServices: number;
  impactedPct: number;
}

/** Transitive upstream BFS: every service that directly or indirectly depends on `serviceName`. */
export function computeBlastRadius(
  serviceName: string,
  services: readonly BlastServiceInput[],
): BlastRadiusInfo {
  const byName = new Map(services.map((s) => [s.name, s]));
  const target = byName.get(serviceName);
  const downstreamDeps = target ? [...target.dependsOn] : [];

  const callersMap = new Map<string, string[]>();
  for (const svc of services) {
    for (const dep of svc.dependsOn) {
      const list = callersMap.get(dep) ?? [];
      list.push(svc.name);
      callersMap.set(dep, list);
    }
  }

  const directCallers = [...(callersMap.get(serviceName) ?? [])];
  const visited = new Set<string>([serviceName]);
  const queue = [...directCallers];
  const upstreamCallers: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    upstreamCallers.push(current);
    for (const parent of callersMap.get(current) ?? []) {
      if (!visited.has(parent)) queue.push(parent);
    }
  }

  const totalServices = services.length;
  const impactedCount = target ? visited.size : 0;
  const impactedPct = totalServices > 0 ? Math.round((impactedCount / totalServices) * 100) : 0;

  return {
    service: serviceName,
    downstreamDeps,
    directCallers,
    upstreamCallers,
    impactedCount,
    totalServices,
    impactedPct,
  };
}

function crossingsBetween(
  upper: readonly string[],
  lower: readonly string[],
  edges: readonly { from: string; to: string }[],
): number {
  const upperIdx = new Map(upper.map((name, idx) => [name, idx]));
  const lowerIdx = new Map(lower.map((name, idx) => [name, idx]));
  const pairs: [number, number][] = [];
  for (const e of edges) {
    const u = upperIdx.get(e.from);
    const l = lowerIdx.get(e.to);
    if (u !== undefined && l !== undefined) pairs.push([u, l]);
  }
  let count = 0;
  for (let i = 0; i < pairs.length; i += 1) {
    for (let j = i + 1; j < pairs.length; j += 1) {
      const [u1, l1] = pairs[i];
      const [u2, l2] = pairs[j];
      if ((u1 < u2 && l1 > l2) || (u1 > u2 && l1 < l2)) count += 1;
    }
  }
  return count;
}

export function countEdgeCrossings(layout: BlastLayout): number {
  const byLayer = new Map<number, string[]>();
  for (const node of [...layout.nodes].sort((a, b) => a.layer - b.layer || a.x - b.x)) {
    const row = byLayer.get(node.layer) ?? [];
    row.push(node.name);
    byLayer.set(node.layer, row);
  }
  const layerNums = [...byLayer.keys()].sort((a, b) => a - b);
  const rawEdges = layout.edges.map((e) => ({ from: e.from.name, to: e.to.name }));
  let total = 0;
  for (let i = 0; i < layerNums.length - 1; i += 1) {
    total += crossingsBetween(
      byLayer.get(layerNums[i])!,
      byLayer.get(layerNums[i + 1])!,
      rawEdges,
    );
  }
  return total;
}

function buildEdgePath(
  from: NodePos,
  to: NodePos,
  fromX: number,
  toX: number,
  width: number,
  skipsLayer: boolean,
): string {
  const direction = Math.sign(to.y - from.y) || 1;
  const y1 = from.y + (direction * BOX_H) / 2;
  const y2 = to.y - direction * (BOX_H / 2 + 3);
  if (skipsLayer) {
    // Route along the nearest outer margin channel so long edges never cut across middle boxes.
    const useLeft = (fromX + toX) / 2 <= width / 2;
    const channelX = useLeft ? Math.max(8, PAD_X / 2) : Math.min(width - 8, width - PAD_X / 2);
    return `M${fromX},${y1} C${channelX},${y1 + direction * 28} ${channelX},${y2 - direction * 28} ${toX},${y2}`;
  }
  const mid = (y1 + y2) / 2;
  return `M${fromX},${y1} C${fromX},${mid} ${toX},${mid} ${toX},${y2}`;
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
  const rawEdges: { from: string; to: string }[] = [];
  for (const svc of services) {
    for (const dep of svc.dependsOn) {
      if (byName.has(dep)) rawEdges.push({ from: svc.name, to: dep });
    }
  }

  // Two passes of barycenter ordering; accept a row reorder only if crossings strictly decrease.
  for (let pass = 0; pass < 2; pass += 1) {
    // Top-down sweep
    for (let i = 1; i < sortedLayerNums.length; i += 1) {
      const upper = layers.get(sortedLayerNums[i - 1])!;
      const lower = layers.get(sortedLayerNums[i])!;
      if (lower.length < 2) continue;
      const upperPos = new Map(upper.map((n, idx) => [n, idx]));
      const before = crossingsBetween(upper, lower, rawEdges);
      const ranked = lower.map((name, origIdx) => {
        const parents = rawEdges
          .filter((e) => e.to === name && upperPos.has(e.from))
          .map((e) => upperPos.get(e.from)!);
        const bary = parents.length
          ? parents.reduce((a, b) => a + b, 0) / parents.length
          : origIdx;
        return { name, bary, origIdx };
      });
      ranked.sort((a, b) => a.bary - b.bary || a.origIdx - b.origIdx);
      const candidate = ranked.map((r) => r.name);
      if (crossingsBetween(upper, candidate, rawEdges) < before) {
        layers.set(sortedLayerNums[i], candidate);
      }
    }
    // Bottom-up sweep
    for (let i = sortedLayerNums.length - 2; i >= 0; i -= 1) {
      const upper = layers.get(sortedLayerNums[i])!;
      const lower = layers.get(sortedLayerNums[i + 1])!;
      if (upper.length < 2) continue;
      const lowerPos = new Map(lower.map((n, idx) => [n, idx]));
      const before = crossingsBetween(upper, lower, rawEdges);
      const ranked = upper.map((name, origIdx) => {
        const children = rawEdges
          .filter((e) => e.from === name && lowerPos.has(e.to))
          .map((e) => lowerPos.get(e.to)!);
        const bary = children.length
          ? children.reduce((a, b) => a + b, 0) / children.length
          : origIdx;
        return { name, bary, origIdx };
      });
      ranked.sort((a, b) => a.bary - b.bary || a.origIdx - b.origIdx);
      const candidate = ranked.map((r) => r.name);
      if (crossingsBetween(candidate, lower, rawEdges) < before) {
        layers.set(sortedLayerNums[i], candidate);
      }
    }
  }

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

  // Compute sorted port offsets per node so multi-edge attachments never overlap.
  const outgoingByNode = new Map<string, { from: NodePos; to: NodePos }[]>();
  const incomingByNode = new Map<string, { from: NodePos; to: NodePos }[]>();
  const pairs: { from: NodePos; to: NodePos }[] = [];

  for (const svc of services) {
    const from = posByName.get(svc.name);
    if (!from) continue;
    for (const dep of svc.dependsOn) {
      const to = posByName.get(dep);
      if (!to) continue;
      const pair = { from, to };
      pairs.push(pair);
      const out = outgoingByNode.get(from.name) ?? [];
      out.push(pair);
      outgoingByNode.set(from.name, out);
      const inc = incomingByNode.get(to.name) ?? [];
      inc.push(pair);
      incomingByNode.set(to.name, inc);
    }
  }

  for (const list of outgoingByNode.values()) {
    list.sort((a, b) => a.to.x - b.to.x || a.to.name.localeCompare(b.to.name));
  }
  for (const list of incomingByNode.values()) {
    list.sort((a, b) => a.from.x - b.from.x || a.from.name.localeCompare(b.from.name));
  }

  const portX = (centerX: number, index: number, count: number): number => {
    if (count <= 1) return centerX;
    const spread = Math.min(BOX_W - 36, (count - 1) * 18);
    return Math.round(centerX - spread / 2 + (spread * index) / (count - 1));
  };

  const edges: BlastEdge[] = pairs.map((pair) => {
    const outList = outgoingByNode.get(pair.from.name)!;
    const incList = incomingByNode.get(pair.to.name)!;
    const fromX = portX(pair.from.x, outList.indexOf(pair), outList.length);
    const toX = portX(pair.to.x, incList.indexOf(pair), incList.length);
    const skipsLayer = Math.abs(pair.to.layer - pair.from.layer) > 1;
    return {
      from: pair.from,
      to: pair.to,
      fromX,
      toX,
      skipsLayer,
      path: buildEdgePath(pair.from, pair.to, fromX, toX, width, skipsLayer),
    };
  });

  const height = Math.max(
    190,
    topPad * 2 + Math.max(0, sortedLayerNums.length - 1) * rowGap + 24,
  );
  return { nodes, edges, width, height };
}
