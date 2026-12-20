import type { AnalyticsBundle, RiskQuadrantLabel } from '@shared/analytics';

interface ReadinessHeatmapsProps {
  analytics: AnalyticsBundle | null;
  loading: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
  onOpenLibrary: (service: string) => void;
}

const QUADRANT_LABEL: Record<RiskQuadrantLabel, string> = {
  drill_now: 'Drill now',
  watch: 'Watch',
  ready: 'Ready',
  low_volume: 'Low volume',
};

function heatClass(count: number, total: number, stale = false): string {
  if (total <= 0 || count <= 0) return 'hm-cell-0';
  const ratio = count / total;
  const level = ratio >= 0.66 ? 3 : ratio >= 0.33 ? 2 : 1;
  return stale ? `hm-cell-stale-${level}` : `hm-cell-${level}`;
}

export function ReadinessHeatmaps({
  analytics,
  loading,
  error,
  onRetry,
  onOpenLibrary,
}: ReadinessHeatmapsProps) {
  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="fd-skeleton" style={{ height: 120 }} />
        <div className="fd-skeleton" style={{ height: 160 }} />
        <div className="fd-skeleton" style={{ height: 120 }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="fd-section-msg error" role="alert">
        <span>{error}</span>
        <button type="button" className="fd-btn" onClick={() => void onRetry()}>
          Retry
        </button>
      </div>
    );
  }

  if (
    !analytics ||
    (analytics.decayMatrix.length === 0 &&
      analytics.riskQuadrant.length === 0 &&
      analytics.dependencyFragility.length === 0)
  ) {
    return (
      <div className="fd-empty">
        <h3>No heatmap data yet</h3>
        <p>Publish a drill or load sample drills to inspect coverage decay, incident risk, and shared dependencies.</p>
      </div>
    );
  }

  const maxIncidents = Math.max(1, ...analytics.riskQuadrant.map((p) => p.incidentCount));
  const svgW = 460;
  const svgH = 220;
  const padL = 48;
  const padR = 28;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  return (
    <div className="hm-stack">
      <p className="fd-help" style={{ margin: 0 }}>
        Aggregated by service, dependency, and decision—never ranks individuals.
        {analytics.sampleOnly ? ' Showing sample data only.' : ''}
      </p>

      {/* 1. Coverage Decay Heatmap */}
      <section className="fd-card hm-section" aria-label="Coverage decay heatmap">
        <h3>Coverage decay heatmap</h3>
        <p className="fd-help">
          Unique listed responders bucketed by their most recent qualifying score (85+). Select a service to open its drills.
        </p>
        {analytics.decayMatrix.length === 0 ? (
          <p className="fd-help">No services recorded yet.</p>
        ) : (
          <div className="fd-table-wrap">
            <table className="fd-table hm-table" aria-label="Coverage decay by service">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>&lt;30 days</th>
                  <th>30–60 days</th>
                  <th>60–90 days</th>
                  <th>90d+ / never</th>
                  <th>Fresh %</th>
                </tr>
              </thead>
              <tbody>
                {analytics.decayMatrix.map((row) => {
                  const total = row.responderCount;
                  const cells: { key: string; label: string; count: number; stale?: boolean }[] = [
                    { key: 'd30', label: 'under 30 days', count: row.buckets.d30 },
                    { key: 'd60', label: '30 to 60 days', count: row.buckets.d60 },
                    { key: 'd90', label: '60 to 90 days', count: row.buckets.d90 },
                    { key: 'stale', label: 'over 90 days or never', count: row.buckets.stale, stale: true },
                  ];
                  return (
                    <tr key={row.service}>
                      <th scope="row">
                        <button
                          type="button"
                          className="fd-btn fd-btn-link fd-service-link"
                          onClick={() => onOpenLibrary(row.service)}
                        >
                          {row.service}
                        </button>
                        {row.isSample && <span className="fd-pill fd-pill-info" style={{ marginLeft: 6 }}>Sample</span>}
                      </th>
                      {cells.map((cell) => {
                        const pct = total > 0 ? Math.round((cell.count / total) * 100) : 0;
                        return (
                          <td key={cell.key}>
                            <button
                              type="button"
                              className={`hm-cell ${heatClass(cell.count, total, cell.stale)}`}
                              onClick={() => onOpenLibrary(row.service)}
                            >
                              <strong>{cell.count}</strong>
                              <span>{pct}%</span>
                              <span className="fd-sr-only">
                                {` — ${row.service}, ${cell.label} (${cell.count} of ${total} responders). Open drills.`}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                      <td>
                        <span className={`fd-pill ${row.freshPct >= 85 ? 'fd-pill-success' : row.freshPct >= 50 ? 'fd-pill-warn' : 'fd-pill-danger'}`}>
                          {row.freshPct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Incident Risk Quadrant */}
      <section className="fd-card hm-section" aria-label="Incident risk quadrant">
        <h3>Incident risk quadrant</h3>
        <p className="fd-help">
          Services in the upper-left quadrant have higher incident volume and lower drill readiness. Click any point to filter the Drill Library.
        </p>
        {analytics.riskQuadrant.length === 0 ? (
          <p className="fd-help">No service readiness points yet.</p>
        ) : (
          <div className="hm-quadrant-wrap">
            <svg
              className="hm-quadrant-svg"
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="group"
              aria-label={`Risk quadrant across ${analytics.riskQuadrant.length} services.`}
            >
              {/* Top-left "Drill now" highlight zone (readiness < 60, upper half) */}
              <rect
                x={padL}
                y={padT}
                width={plotW * 0.6}
                height={plotH * 0.55}
                className="hm-zone-danger"
              />
              <text x={padL + 6} y={padT + 14} className="hm-zone-label">Drill now</text>

              {/* Axes */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} className="hm-axis" />
              <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} className="hm-axis" />
              <text x={padL + plotW / 2} y={svgH - 6} textAnchor="middle" className="hm-axis-label">
                Readiness % (0–100)
              </text>
              <text
                x={12}
                y={padT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 12 ${padT + plotH / 2})`}
                className="hm-axis-label"
              >
                Incidents
              </text>
              <text x={padL} y={padT + plotH + 14} className="hm-tick">0%</text>
              <text x={padL + plotW * 0.6} y={padT + plotH + 14} textAnchor="middle" className="hm-tick">60%</text>
              <text x={padL + plotW} y={padT + plotH + 14} textAnchor="end" className="hm-tick">100%</text>

              {analytics.riskQuadrant.map((pt, idx) => {
                const xPct = pt.readinessPct ?? 0;
                const cx = padL + (xPct / 100) * plotW;
                const cy = padT + plotH - (pt.incidentCount / maxIncidents) * (plotH - 16) - 8;
                const r = Math.min(13, 5 + pt.publishedDrillCount * 2);
                const labelY = cy - r - 4 < padT + 12 ? cy + r + 12 : cy - r - 4;
                const labelAnchor = xPct >= 82 ? 'end' : xPct <= 18 ? 'start' : 'middle';
                const labelX = xPct >= 82 ? cx + r : xPct <= 18 ? Math.max(padL + 4, cx - r) : cx;
                return (
                  <g
                    key={`${pt.service}-${idx}`}
                    className={`hm-dot hm-dot-${pt.quadrant}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${pt.service}: ${pt.incidentCount} incidents, ${pt.readinessPct ?? 0}% ready, ${QUADRANT_LABEL[pt.quadrant]}. Open drills.`}
                    onClick={() => onOpenLibrary(pt.service)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenLibrary(pt.service);
                      }
                    }}
                  >
                    <title>{`${pt.service} — ${pt.incidentCount} incidents, ${pt.readinessPct ?? 'N/A'}% ready (${QUADRANT_LABEL[pt.quadrant]})`}</title>
                    <circle cx={cx} cy={cy} r={r} />
                    <text x={labelX} y={labelY} textAnchor={labelAnchor} className="hm-dot-label">
                      {pt.service}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="hm-quadrant-list">
              {analytics.riskQuadrant.map((pt) => (
                <div className="hm-quadrant-row" key={pt.service}>
                  <button
                    type="button"
                    className="fd-btn fd-btn-link fd-service-link"
                    onClick={() => onOpenLibrary(pt.service)}
                  >
                    {pt.service}
                  </button>
                  <span>{pt.incidentCount} {pt.incidentCount === 1 ? 'incident' : 'incidents'}</span>
                  <span>{pt.readinessPct === null ? 'No responders' : `${pt.readinessPct}% ready`}</span>
                  <span className={`fd-pill ${pt.quadrant === 'drill_now' ? 'fd-pill-danger' : pt.quadrant === 'ready' ? 'fd-pill-success' : pt.quadrant === 'watch' ? 'fd-pill-warn' : 'fd-pill-info'}`}>
                    {QUADRANT_LABEL[pt.quadrant]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Shared-Dependency Fragility & Trap Hotspots */}
      <section className="fd-card hm-section" aria-label="Shared dependency fragility and trap hotspots">
        <h3>Shared-dependency fragility &amp; trap hotspots</h3>
        <p className="fd-help">
          Dependencies impacted across published drills and recorded cascade traps, plus actions frequently mistaken during practice.
        </p>

        {analytics.dependencyFragility.length > 0 && (
          <div className="hm-frag-list">
            {analytics.dependencyFragility.slice(0, 8).map((dep) => (
              <div className="hm-frag-row" key={dep.dependency}>
                <div className="hm-frag-head">
                  <strong>{dep.dependency}</strong>
                  <span className="fd-help" style={{ margin: 0 }}>
                    {dep.drillPresenceCount} {dep.drillPresenceCount === 1 ? 'drill' : 'drills'} · {dep.trapBlastCount} trap {dep.trapBlastCount === 1 ? 'link' : 'links'} · {dep.observedDownHits} observed down {dep.observedDownHits === 1 ? 'hit' : 'hits'}
                  </span>
                </div>
                <div
                  className="hm-bar-track"
                  role="progressbar"
                  aria-valuenow={dep.fragilityScore}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${dep.dependency} fragility score ${dep.fragilityScore} of 100`}
                >
                  <span className="hm-bar-fill" style={{ width: `${Math.max(4, dep.fragilityScore)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}

        <h4 style={{ margin: '14px 0 6px', fontSize: 14 }}>Confusing traps (runbook smell detector)</h4>
        {analytics.trapHotspots.length === 0 ? (
          <p className="fd-help" style={{ margin: 0 }}>
            No recorded trap hits yet. Play drills to highlight tempting wrong moves.
          </p>
        ) : (
          <div className="hm-traps">
            {analytics.trapHotspots.slice(0, 6).map((t) => (
              <div className="hm-trap-row" key={`${t.drillId}:${t.trapLabel}`}>
                <div>
                  <strong>{t.trapLabel}</strong>
                  <div className="fd-help" style={{ margin: 0 }}>
                    {t.drillId} · {t.serviceName} · hit in {t.hitCount} of {t.attemptCount} attempts ({t.hitRatePct}%)
                  </div>
                </div>
                {t.isFootgun && <span className="fd-pill fd-pill-danger">Runbook footgun</span>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
