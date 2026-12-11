import { useEffect, useMemo, useRef, useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';

interface BlastMapProps {
  primaryService: string;
  services: DrillService[];
  serviceStatus: Record<string, ServiceStatus>;
  lastBlastMessage?: string | null;
}

interface NodePos {
  name: string;
  layer: number;
  x: number;
  y: number;
}

const STATUS_STYLE: Record<
  ServiceStatus,
  { fill: string; stroke: string; text: string }
> = {
  healthy: { fill: '#15803d', stroke: '#4ade80', text: '#f0fdf4' },
  degraded: { fill: '#b45309', stroke: '#fbbf24', text: '#fffbeb' },
  down: { fill: '#b91c1c', stroke: '#f87171', text: '#fef2f2' },
};

function computeLayout(
  primaryService: string,
  services: DrillService[],
): { nodes: NodePos[]; edges: { from: NodePos; to: NodePos }[]; height: number } {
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
  // Place them one layer below the deepest dependency they point to (or layer 2).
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
  const svgWidth = 460;
  const rowGap = 78;
  const topPad = 34;

  const posByName = new Map<string, NodePos>();
  const nodes: NodePos[] = [];

  sortedLayerNums.forEach((layerNum, rowIndex) => {
    const row = layers.get(layerNum)!;
    const step = svgWidth / (row.length + 1);
    const y = topPad + rowIndex * rowGap;
    row.forEach((name, colIdx) => {
      const pos: NodePos = {
        name,
        layer: rowIndex,
        x: Math.round(step * (colIdx + 1)),
        y,
      };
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

  const height = Math.max(190, topPad * 2 + (sortedLayerNums.length - 1) * rowGap + 24);
  return { nodes, edges, height };
}

export function BlastMap({
  primaryService,
  services,
  serviceStatus,
  lastBlastMessage,
}: BlastMapProps) {
  const prevStatusRef = useRef<Record<string, ServiceStatus>>({});
  const [pulsing, setPulsing] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const prev = prevStatusRef.current;
    const changed: Record<string, boolean> = {};
    let anyChanged = false;
    for (const [name, st] of Object.entries(serviceStatus)) {
      if (prev[name] && prev[name] !== st) {
        changed[name] = true;
        anyChanged = true;
      }
    }
    prevStatusRef.current = { ...serviceStatus };
    if (!anyChanged) return;

    setPulsing(changed);
    const timer = window.setTimeout(() => setPulsing({}), 950);
    return () => window.clearTimeout(timer);
  }, [serviceStatus]);

  const { nodes, edges, height } = useMemo(
    () => computeLayout(primaryService, services),
    [primaryService, services],
  );

  const boxW = 124;
  const boxH = 36;

  return (
    <div className="bm-panel" aria-label="Service blast map">
      <div className="wr-kicker" style={{ marginBottom: 8 }}>
        BLAST MAP
      </div>
      <svg
        className="bm-canvas"
        viewBox={`0 0 460 ${height}`}
        role="img"
        aria-label="Service dependency and outage status map"
      >
        {edges.map((edge) => {
          const fromDown =
            serviceStatus[edge.from.name] === 'down' ||
            serviceStatus[edge.to.name] === 'down';
          return (
            <line
              key={`${edge.from.name}->${edge.to.name}`}
              x1={edge.from.x}
              y1={edge.from.y}
              x2={edge.to.x}
              y2={edge.to.y}
              stroke={fromDown ? '#ef4444' : '#334155'}
              strokeWidth={fromDown ? 2 : 1.5}
              strokeDasharray={fromDown ? '4 3' : undefined}
              style={{ transition: 'stroke 0.85s ease' }}
            />
          );
        })}

        {nodes.map((node) => {
          const status: ServiceStatus = serviceStatus[node.name] ?? 'healthy';
          const palette = STATUS_STYLE[status];
          const isPulsing = Boolean(pulsing[node.name]);
          return (
            <g
              key={node.name}
              className={isPulsing ? 'bm-node-pulse' : undefined}
            >
              <rect
                className="bm-node-rect"
                x={node.x - boxW / 2}
                y={node.y - boxH / 2}
                width={boxW}
                height={boxH}
                rx={8}
                fill={palette.fill}
                stroke={palette.stroke}
                strokeWidth={1.6}
              />
              <text
                x={node.x}
                y={node.y + 4}
                textAnchor="middle"
                fill={palette.text}
                fontSize={12}
                fontWeight={600}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {node.name.length > 16 ? `${node.name.slice(0, 15)}…` : node.name}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="bm-blast-note" aria-live="polite">
        {lastBlastMessage ?? ''}
      </div>

      <div className="bm-legend">
        <span>
          <span className="bm-dot" style={{ background: '#ef4444' }} />
          red down
        </span>
        <span>
          <span className="bm-dot" style={{ background: '#f59e0b' }} />
          amber degraded
        </span>
        <span>
          <span className="bm-dot" style={{ background: '#22c55e' }} />
          green healthy
        </span>
      </div>
    </div>
  );
}
