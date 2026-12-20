import { useId, useEffect, useMemo, useRef, useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { Icon } from '../Icon';
import { BOX_H, BOX_W, computeBlastLayout, computeBlastRadius } from './blastLayout';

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
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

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

  useEffect(() => {
    if (selectedNode && !services.some((s) => s.name === selectedNode)) {
      setSelectedNode(null);
    }
  }, [services, selectedNode]);

  useEffect(() => {
    if (!selectedNode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedNode(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNode]);

  const { nodes, edges, width, height } = useMemo(
    () => computeBlastLayout(primaryService, services),
    [primaryService, services],
  );

  const inspector = useMemo(
    () => (selectedNode ? computeBlastRadius(selectedNode, services) : null),
    [selectedNode, services],
  );

  const arrowId = useId().replace(/:/g, '');
  const statusOf = (name: string) => serviceStatus[name] ?? 'healthy';
  const downCount = services.filter(({ name }) => statusOf(name) === 'down').length;
  const downPct = services.length > 0 ? Math.round((downCount / services.length) * 100) : 0;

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
        <div className="bm-head-meta">
          {downCount > 0 && (
            <span className="bm-impact-badge" role="status">
              {downPct}% impacted · {downCount}/{services.length} down
            </span>
          )}
          <span>{services.length} {services.length === 1 ? 'service' : 'services'}</span>
        </div>
      </div>
      <svg
        className="bm-canvas"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={`Service dependency and outage status map. ${summary}`}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L8 4 L0 8 Z" fill="context-stroke" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const fromDown =
            serviceStatus[edge.from.name] === 'down' ||
            serviceStatus[edge.to.name] === 'down';
          return (
            <path
              key={`${edge.from.name}->${edge.to.name}`}
              d={edge.path}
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
          const isSelected = selectedNode === node.name;
          return (
            <g
              key={node.name}
              className={`bm-node${isPulsing ? ' bm-node-pulse' : ''}${isSelected ? ' bm-node-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => setSelectedNode(isSelected ? null : node.name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedNode(isSelected ? null : node.name);
                }
              }}
            >
              <title>
                {node.name} ({status}) — click to inspect dependencies
              </title>
              <rect
                className="bm-node-rect"
                x={node.x - BOX_W / 2}
                y={node.y - BOX_H / 2}
                width={BOX_W}
                height={BOX_H}
                rx={8}
                fill={palette.fill}
                stroke={isSelected ? '#ffffff' : palette.stroke}
                strokeWidth={isSelected ? 2.4 : 1.6}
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

      {inspector && (
        <div className="bm-inspector" role="region" aria-label={`Details for ${inspector.service}`}>
          <div className="bm-inspector-head">
            <div>
              <strong>{inspector.service}</strong>{' '}
              <span className={`bm-status-chip bm-status-${statusOf(inspector.service)}`}>
                {statusOf(inspector.service)}
              </span>
            </div>
            <button
              type="button"
              className="fd-btn fd-btn-link"
              onClick={() => setSelectedNode(null)}
            >
              Close
            </button>
          </div>
          <p className="bm-inspector-line">
            <strong>Blast radius if down:</strong> {inspector.impactedPct}% ({inspector.impactedCount}/{inspector.totalServices} services)
          </p>
          <p className="bm-inspector-line">
            <strong>Upstream callers:</strong>{' '}
            {inspector.upstreamCallers.length > 0 ? inspector.upstreamCallers.join(', ') : 'None'}
          </p>
          <p className="bm-inspector-line">
            <strong>Depends on:</strong>{' '}
            {inspector.downstreamDeps.length > 0 ? inspector.downstreamDeps.join(', ') : 'None (leaf dependency)'}
          </p>
        </div>
      )}

      <div
        className={`bm-blast-note${recovered ? ' recovered' : ''}`}
        aria-live="polite"
      >
        {lastBlastMessage ?? ''}
      </div>

      <div className="bm-legend">
        <span>Service → dependency (click node to inspect)</span>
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
