import { useId, useEffect, useMemo, useRef, useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { Icon } from '../Icon';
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
  healthy: { fill: '#102f31', stroke: '#379a82', text: '#86efd0' },
  degraded: { fill: '#382a1d', stroke: '#d98c3d', text: '#ffd28a' },
  down: { fill: '#401d2b', stroke: '#f37478', text: '#ffb3b7' },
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

  const arrowId = useId().replace(/:/g, '');
  const statusOf = (name: string) => serviceStatus[name] ?? 'healthy';
  const serviceList = services.map(({ name, dependsOn }) => (
    <div key={name}>
      <strong>{name}</strong> · {statusOf(name)}
      {dependsOn.length > 0 && <p>Depends on {dependsOn.join(', ')}</p>}
    </div>
  ));
  const summary = services.map(({ name }) => `${name}: ${statusOf(name)}`).join(', ');

  return (
    <div className="bm-panel" aria-label="Service dependencies">
      <div className="bm-heading">
        <h3><Icon name="network" /> Service dependencies</h3>
        <span>{services.length} {services.length === 1 ? 'service' : 'services'}</span>
      </div>
      <svg
        className="bm-canvas"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Service dependency and outage status map. ${summary}`}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill="context-stroke" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const direction = Math.sign(edge.to.y - edge.from.y);
          const y1 = edge.from.y + direction * BOX_H / 2;
          const y2 = edge.to.y - direction * (BOX_H / 2 + 3);
          const mid = (y1 + y2) / 2;
          const fromDown =
            serviceStatus[edge.from.name] === 'down' ||
            serviceStatus[edge.to.name] === 'down';
          return (
            <path
              key={`${edge.from.name}->${edge.to.name}`}
              d={`M${edge.from.x},${y1} C${edge.from.x},${mid} ${edge.to.x},${mid} ${edge.to.x},${y2}`}
              markerEnd={`url(#${arrowId})`}
              fill="none"
              stroke={fromDown ? '#ff747b' : '#6584a5'}
              strokeWidth={fromDown ? 2.2 : 1.6}
              strokeDasharray={fromDown ? '5 4' : undefined}
            />
          );
        })}

        {nodes.map((node) => {
          const status = statusOf(node.name);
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
                y={node.y - 2}
                textAnchor="middle"
                fill={palette.text}
                fontSize={12.5}
                fontWeight={600}
                fontFamily="var(--fd-font)"
              >
                {node.name.length > 16 ? `${node.name.slice(0, 15)}…` : node.name}
              </text>
              <text x={node.x} y={node.y + 13} fill={palette.text} textAnchor="middle" fontSize={11}>
                {status}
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
        <span>Service → dependency</span>
        {(['down', 'degraded', 'healthy'] as const).map((status) => (
          <span key={status}>
            <span className="bm-dot" style={{ background: STATUS_STYLE[status].stroke }} />
            {services.filter(({ name }) => statusOf(name) === status).length} {status}
          </span>
        ))}
      </div>
      <div className="bm-list bm-compact">{serviceList}</div>
      <details className="bm-list bm-expand">
        <summary>Service details</summary>
        {serviceList}
      </details>
    </div>
  );
}
