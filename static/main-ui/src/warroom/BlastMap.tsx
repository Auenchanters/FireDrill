import { useEffect, useMemo, useRef, useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { BOX_H, BOX_W, computeBlastLayout } from './blastLayout';

interface BlastMapProps {
  primaryService: string;
  services: DrillService[];
  serviceStatus: Record<string, ServiceStatus>;
  lastBlastMessage?: string | null;
  recovered?: boolean;
}

const STATUS_STYLE: Record<
  ServiceStatus,
  { fill: string; stroke: string; text: string }
> = {
  healthy: { fill: '#15803d', stroke: '#4ade80', text: '#f0fdf4' },
  degraded: { fill: '#b45309', stroke: '#fbbf24', text: '#fffbeb' },
  down: { fill: '#b91c1c', stroke: '#f87171', text: '#fef2f2' },
};

export function BlastMap({
  primaryService,
  services,
  serviceStatus,
  lastBlastMessage,
  recovered = false,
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

  const { nodes, edges, width, height } = useMemo(
    () => computeBlastLayout(primaryService, services),
    [primaryService, services],
  );

  return (
    <div className="bm-panel" aria-label="Service blast map">
      <div className="wr-kicker" style={{ marginBottom: 8 }}>
        BLAST MAP
      </div>
      <svg
        className="bm-canvas"
        viewBox={`0 0 ${width} ${height}`}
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
              <title>
                {node.name} ({status})
              </title>
              <rect
                className="bm-node-rect"
                x={node.x - BOX_W / 2}
                y={node.y - BOX_H / 2}
                width={BOX_W}
                height={BOX_H}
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

      <div
        className={`bm-blast-note${recovered ? ' recovered' : ''}`}
        aria-live="polite"
      >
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
