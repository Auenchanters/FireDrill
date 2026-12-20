import { useMemo } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { BOX_H, BOX_W, computeBlastLayout } from './blastLayout';

interface MiniTopologyProps {
  primaryService: string;
  services: DrillService[];
  initialDegraded?: string[];
  statusMap?: Record<string, ServiceStatus>;
  variant?: 'card' | 'compact' | 'review';
}

const MINI_PALETTE: Record<ServiceStatus, { head: string; stroke: string; dot: string }> = {
  healthy: { head: '#1b463a', stroke: '#3ecf9a', dot: '#3ecf9a' },
  degraded: { head: '#543912', stroke: '#f5a524', dot: '#f5a524' },
  down: { head: '#581d25', stroke: '#ff5c67', dot: '#ff5c67' },
};

export function MiniTopology({
  primaryService,
  services,
  initialDegraded = [],
  statusMap,
  variant = 'card',
}: MiniTopologyProps) {
  const { nodes, edges } = useMemo(
    () => computeBlastLayout(primaryService, services),
    [primaryService, services],
  );

  if (services.length === 0) return null;

  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const minX = Math.min(...xs) - BOX_W / 2 - 18;
  const maxX = Math.max(...xs) + BOX_W / 2 + 18;
  const minY = Math.min(...ys) - BOX_H / 2 - 14;
  const maxY = Math.max(...ys) + BOX_H / 2 + 14;
  const vbW = Math.max(240, maxX - minX);
  const vbH = Math.max(96, maxY - minY);
  const padX = (vbW - (maxX - minX)) / 2;
  const padY = (vbH - (maxY - minY)) / 2;

  const statusOf = (name: string): ServiceStatus => {
    if (statusMap && statusMap[name]) return statusMap[name];
    return initialDegraded.includes(name) ? 'degraded' : 'healthy';
  };

  return (
    <div className={`fd-mini-topo${variant !== 'card' ? ` ${variant}` : ''}`} aria-hidden="true">
      <svg viewBox={`${minX - padX} ${minY - padY} ${vbW} ${vbH}`} focusable="false">
        {edges.map((edge) => {
          const dir = Math.sign(edge.to.y - edge.from.y) || 1;
          const y1 = edge.from.y + (dir * BOX_H) / 2;
          const y2 = edge.to.y - (dir * BOX_H) / 2;
          const mid = (y1 + y2) / 2;
          const stFrom = statusOf(edge.from.name);
          const stTo = statusOf(edge.to.name);
          const hot = stFrom === 'down' || stTo === 'down';
          const warm = !hot && (stFrom === 'degraded' || stTo === 'degraded');
          return (
            <path
              key={`${edge.from.name}->${edge.to.name}`}
              d={`M${edge.from.x},${y1} C${edge.from.x},${mid} ${edge.to.x},${mid} ${edge.to.x},${y2}`}
              fill="none"
              stroke={hot ? '#ff5c67' : warm ? '#d99b2c' : '#58677f'}
              strokeWidth={hot ? 3.2 : 2.2}
              strokeDasharray={hot ? '7 5' : undefined}
            />
          );
        })}
        {nodes.map((node) => {
          const st = statusOf(node.name);
          const p = MINI_PALETTE[st];
          const x = node.x - BOX_W / 2;
          const y = node.y - BOX_H / 2;
          return (
            <g key={node.name}>
              <rect x={x} y={y} width={BOX_W} height={BOX_H} rx={8} fill="#22252b" stroke={p.stroke} strokeWidth={1.8} />
              <rect x={x + 1} y={y + 1} width={BOX_W - 2} height={13} rx={7} fill={p.head} />
              <circle cx={node.x} cy={y} r={4} fill={p.dot} stroke="#16171a" strokeWidth={1.6} />
              <circle cx={node.x} cy={y + BOX_H} r={4} fill={p.dot} stroke="#16171a" strokeWidth={1.6} />
              <text
                x={node.x}
                y={y + 31}
                textAnchor="middle"
                fill="#e5e8f0"
                fontSize={12.5}
                fontWeight={600}
                fontFamily="var(--fd-mono)"
              >
                {node.name.length > 14 ? `${node.name.slice(0, 13)}…` : node.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
