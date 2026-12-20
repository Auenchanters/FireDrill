import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { DrillService, ServiceStatus } from '@shared/types';
import { Icon } from '../Icon';

const BlenderGraph = lazy(() => import('./BlenderGraph'));

interface BlastMapProps {
  primaryService: string;
  services: DrillService[];
  serviceStatus: Record<string, ServiceStatus>;
  lastBlastMessage?: string | null;
  recovered?: boolean;
}

const STATUS_DOT: Record<ServiceStatus, string> = {
  healthy: '#3ecf9a',
  degraded: '#f5a524',
  down: '#ff5c67',
};

export function BlastMap({
  primaryService,
  services,
  serviceStatus,
  lastBlastMessage,
  recovered = false,
}: BlastMapProps) {
  const prevStatusRef = useRef<Record<string, ServiceStatus>>({});
  const waveSeqRef = useRef(0);
  const [shockwaves, setShockwaves] = useState<Record<string, number>>({});
  const [tremorNodes, setTremorNodes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const prev = prevStatusRef.current;
    const newlyDown: string[] = [];
    const newlyRecovered: string[] = [];

    for (const [name, st] of Object.entries(serviceStatus)) {
      const prior = prev[name];
      if (!prior || prior === st) continue;
      if (st === 'down') newlyDown.push(name);
      else if (st === 'healthy') newlyRecovered.push(name);
    }
    prevStatusRef.current = { ...serviceStatus };

    if (newlyDown.length === 0 && newlyRecovered.length === 0) return;

    const seq = ++waveSeqRef.current;
    const nextWaves: Record<string, number> = {};
    const nextTremors: Record<string, boolean> = {};

    for (const name of newlyDown) {
      nextWaves[name] = seq;
      nextTremors[name] = true;
    }
    if (recovered) {
      for (const svc of services) {
        nextWaves[svc.name] = seq;
      }
    }

    setShockwaves((curr) => ({ ...curr, ...nextWaves }));
    if (newlyDown.length > 0) setTremorNodes(nextTremors);
    const tremorTimer = newlyDown.length > 0 ? window.setTimeout(() => setTremorNodes({}), 360) : undefined;
    const waveTimer = window.setTimeout(() => setShockwaves({}), 820);
    return () => {
      if (tremorTimer) window.clearTimeout(tremorTimer);
      window.clearTimeout(waveTimer);
    };
  }, [serviceStatus, recovered, services]);

  const statusOf = (name: string) => serviceStatus[name] ?? 'healthy';
  const downCount = services.filter(({ name }) => statusOf(name) === 'down').length;
  const downPct = services.length > 0 ? Math.round((downCount / services.length) * 100) : 0;
  const serviceList = services.map(({ name, dependsOn }) => {
    const st = statusOf(name);
    return (
      <div key={name}>
        <div className="bm-compact-row">
          <span className="bm-dot" style={{ background: STATUS_DOT[st] }} aria-hidden="true" />
          <strong>{name}</strong>
          <span>· {st}</span>
        </div>
        {dependsOn.length > 0 && <p>Depends on {dependsOn.join(', ')}</p>}
      </div>
    );
  });
  const summary = services.map(({ name }) => `${name}: ${statusOf(name)}`).join(', ');

  return (
    <section className="bm-panel" aria-label="Service dependencies">
      <div className="bm-heading">
        <h3>
          <Icon name="network" size={15} /> Service dependencies
        </h3>
        <div className="bm-head-meta">
          {downCount > 0 && (
            <span className="bm-impact-badge" role="status">
              {downPct}% impacted · {downCount}/{services.length} down
            </span>
          )}
          <span className="bm-heading-meta">
            {services.length} {services.length === 1 ? 'service' : 'services'}
          </span>
        </div>
      </div>

      <Suspense fallback={<div className="bm-rf-skeleton" aria-hidden="true" />}>
        <BlenderGraph
          primaryService={primaryService}
          services={services}
          serviceStatus={serviceStatus}
          shockwaves={shockwaves}
          tremorNodes={tremorNodes}
          recovered={recovered}
          summary={summary}
        />
      </Suspense>

      <div
        className={`bm-blast-note${recovered ? ' recovered' : ''}`}
        aria-live="polite"
      >
        {lastBlastMessage ?? ''}
      </div>

      <div className="bm-legend">
        <span>Caller → dependency (click node to inspect)</span>
        {(['down', 'degraded', 'healthy'] as const).map((status) => (
          <span key={status}>
            <span className="bm-dot" style={{ background: STATUS_DOT[status] }} aria-hidden="true" />
            {services.filter(({ name }) => statusOf(name) === status).length} {status}
          </span>
        ))}
      </div>

      <div className="bm-list bm-compact">{serviceList}</div>
      <details className="bm-list bm-expand">
        <summary>Service details</summary>
        {serviceList}
      </details>
    </section>
  );
}
