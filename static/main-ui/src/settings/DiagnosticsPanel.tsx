import { useCallback, useState } from 'react';
import { exportAuditCsv, type DiagnosticsBundle } from '@shared/diagnostics';
import { getDiagnostics } from '../lib/api';

interface DiagnosticsPanelProps {
  onBuildDrillForService: (service: string) => void;
}

export function DiagnosticsPanel({ onBuildDrillForService }: DiagnosticsPanelProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DiagnosticsBundle | null>(null);
  const [traceFilter, setTraceFilter] = useState<'all' | 'ok' | 'skipped' | 'error'>('all');
  const [csvCopied, setCsvCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getDiagnostics());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load diagnostics.');
    } finally {
      setLoading(false);
    }
  }, []);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !data && !loading) void load();
  }

  async function handleExportCsv() {
    if (!data) return;
    const csv = exportAuditCsv(data.auditLog);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `firedrill-audit-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setCsvCopied(true);
      window.setTimeout(() => setCsvCopied(false), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(csv);
        setCsvCopied(true);
        window.setTimeout(() => setCsvCopied(false), 2200);
      } catch {
        setError('Could not download or copy the audit CSV.');
      }
    }
  }

  const filteredTrace = (data?.liveModeTrace ?? []).filter(
    (ev) => traceFilter === 'all' || ev.outcome === traceFilter,
  );

  return (
    <section className="fd-card fd-diag" aria-label="Diagnostics and agent radar">
      <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ margin: 0 }}>Diagnostics &amp; agent radar</h3>
          <p className="fd-help" style={{ margin: '4px 0 0' }}>
            MCP tool hit rates, service blind spots, Live Mode trace, and admin audit log (aggregated, zero raw incident text).
          </p>
        </div>
        <div className="fd-actions">
          <button
            type="button"
            className="fd-btn"
            aria-expanded={open}
            onClick={toggleOpen}
          >
            {open ? 'Hide diagnostics' : 'Open diagnostics'}
          </button>
          {open && (
            <button type="button" className="fd-btn" disabled={loading} onClick={() => void load()}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          )}
        </div>
      </div>

      {open && loading && (
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          <div className="fd-skeleton" style={{ height: 54 }} />
          <div className="fd-skeleton" style={{ height: 54 }} />
        </div>
      )}

      {open && error && (
        <div className="fd-section-msg error" role="alert" style={{ marginTop: 12 }}>
          <span>{error}</span>
          <button type="button" className="fd-btn" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {open && !loading && data && (
        <div className="fd-diag-body">
          {/* 1. MCP Agent Radar */}
          <div className="fd-diag-block">
            <h4>MCP agent radar (last 30 days · {data.totalMcpCalls} calls, {data.zeroHitCalls} zero-hit)</h4>
            {data.mcpRadar.length === 0 ? (
              <p className="fd-help" style={{ margin: 0 }}>No MCP calls recorded yet.</p>
            ) : (
              <div className="fd-table-wrap">
                <table className="fd-table" aria-label="MCP tool performance">
                  <thead>
                    <tr>
                      <th>Tool</th>
                      <th>Calls</th>
                      <th>Hit rate</th>
                      <th>Avg ms</th>
                      <th>p95 ms</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.mcpRadar.map((row) => (
                      <tr key={row.tool}>
                        <td><code>{row.tool}</code></td>
                        <td>{row.calls}</td>
                        <td>{row.hitRatePct}% ({row.hits}/{row.hits + row.misses})</td>
                        <td>{row.avgMs} ms</td>
                        <td>{row.p95Ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 2. Blind-Spot Detector */}
          <div className="fd-diag-block">
            <h4>Agent blind-spot detector</h4>
            {data.blindSpots.length === 0 ? (
              <p className="fd-help" style={{ margin: 0 }}>
                No uncovered services searched by coding agents yet.
              </p>
            ) : (
              <div className="fd-diag-list">
                {data.blindSpots.map((spot) => (
                  <div className="fd-diag-row" key={spot.service}>
                    <div>
                      <strong>{spot.service}</strong>
                      <div className="fd-help" style={{ margin: 0 }}>
                        {spot.missCount} zero-hit {spot.missCount === 1 ? 'query' : 'queries'} via {spot.tools.join(', ')} · 0 published drills
                      </div>
                    </div>
                    <button
                      type="button"
                      className="fd-btn"
                      onClick={() => onBuildDrillForService(spot.service)}
                    >
                      Build drill for {spot.service}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Live Mode Trace */}
          <div className="fd-diag-block">
            <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
              <h4 style={{ margin: 0 }}>Live Mode trace (last 50)</h4>
              <div className="fd-actions" role="group" aria-label="Filter Live Mode trace">
                {(['all', 'ok', 'skipped', 'error'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`fd-btn${traceFilter === k ? ' fd-btn-primary' : ''}`}
                    aria-pressed={traceFilter === k}
                    onClick={() => setTraceFilter(k)}
                  >
                    {k === 'ok' ? 'Posted' : k === 'all' ? 'All' : k[0].toUpperCase() + k.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            {filteredTrace.length === 0 ? (
              <p className="fd-help" style={{ margin: 0 }}>No Live Mode trace events in this filter.</p>
            ) : (
              <div className="fd-diag-list">
                {filteredTrace.slice(0, 15).map((ev) => (
                  <div className="fd-diag-row" key={ev.eventId}>
                    <span>
                      <code>{ev.targetRef ?? '—'}</code> · <strong>{ev.reasonCode ?? ev.action}</strong>
                      {ev.score !== null && ev.score !== undefined ? ` (score ${ev.score})` : ''}
                    </span>
                    <span className={`fd-pill ${ev.outcome === 'ok' ? 'fd-pill-success' : ev.outcome === 'error' ? 'fd-pill-danger' : 'fd-pill-info'}`}>
                      {ev.outcome}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Admin Audit Log */}
          <div className="fd-diag-block">
            <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
              <h4 style={{ margin: 0 }}>Admin audit log (last 50)</h4>
              <button
                type="button"
                className="fd-btn"
                disabled={data.auditLog.length === 0}
                onClick={() => void handleExportCsv()}
              >
                {csvCopied ? 'CSV exported' : 'Export CSV'}
              </button>
            </div>
            {data.auditLog.length === 0 ? (
              <p className="fd-help" style={{ margin: 0 }}>No admin actions logged yet.</p>
            ) : (
              <div className="fd-diag-list">
                {data.auditLog.slice(0, 15).map((ev) => (
                  <div className="fd-diag-row" key={ev.eventId}>
                    <span>
                      <code>{ev.actorHash ?? 'anon'}</code> · <strong>{ev.action}</strong>
                      {ev.targetRef ? ` (${ev.targetRef})` : ''}
                    </span>
                    <span className={`fd-pill ${ev.outcome === 'ok' ? 'fd-pill-success' : ev.outcome === 'denied' ? 'fd-pill-danger' : 'fd-pill-warn'}`}>
                      {ev.outcome}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
