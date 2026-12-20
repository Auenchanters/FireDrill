import { Icon } from '../Icon';
import { Fragment, useCallback, useEffect, useState } from 'react';
import type { AnalyticsBundle } from '@shared/analytics';
import { safeCsvCell } from '@shared/diagnostics';
import { READINESS_SCOPE } from '@shared/readiness';
import { READY_SCORE } from '@shared/score';
import { sampleSource } from '@shared/provenance';
import type { DrillScenario, ServiceReadiness } from '@shared/types';
import { getAnalytics } from '../lib/api';
import { ReadinessHeatmaps } from './ReadinessHeatmaps';

interface ReadinessTabProps {
  rows: ServiceReadiness[];
  drills: DrillScenario[];
  canManage: boolean;
  onOpenLibrary: (service: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'No attempts';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function pillClass(drilled: number, total: number): string {
  if (drilled === 0) return 'fd-pill-danger';
  if (drilled >= total) return 'fd-pill-success';
  return 'fd-pill-warn';
}

export function ReadinessTab({ rows, drills, canManage, onOpenLibrary, loading, error, onRetry }: ReadinessTabProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [view, setView] = useState<'table' | 'heatmaps'>('table');
  const [analytics, setAnalytics] = useState<AnalyticsBundle | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);

  function exportReadinessCsv() {
    // Blame-free service-level summary only; zero individual scores or account IDs.
    const header = ['service', 'drilled_responders', 'total_responders', 'coverage_pct', 'last_attempt', 'published_drills']
      .map(safeCsvCell)
      .join(',');
    const lines = rows.map((r) => {
      const pct = r.responderCount > 0 ? Math.round((r.drilledCount / r.responderCount) * 100) : 0;
      return [
        r.service,
        r.drilledCount,
        r.responderCount,
        `${pct}%`,
        r.lastDrillAt ?? 'No attempts',
        r.publishedDrillIds.join('; '),
      ]
        .map(safeCsvCell)
        .join(',');
    });
    const csv = [header, ...lines].join('\n');
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `firedrill-readiness-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExported(true);
      window.setTimeout(() => setExported(false), 2200);
    } catch { /* non-fatal */ }
  }

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      setAnalytics(await getAnalytics());
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Could not load reliability heatmaps.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'heatmaps') void loadAnalytics();
  }, [view, rows, drills.length, loadAnalytics]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="fd-skeleton" style={{ height: 42 }} />
        <div className="fd-skeleton" style={{ height: 42 }} />
        <div className="fd-skeleton" style={{ height: 42 }} />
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

  if (rows.length === 0) {
    return (
      <div className="fd-empty">
        <h3>No service readiness data yet</h3>
        <p>
          {canManage ? 'Publish a drill in the library to start tracking results for a service.'
            : 'Ask a Jira administrator to publish a drill for an incident you can access.'}
        </p>
      </div>
    );
  }

  const samples = new Set(drills.filter(sampleSource).map(d => d.drillId));
  return (
    <div>
      <div className="fd-page-head">
        <div>
          <h2>Service readiness</h2>
          <p>Coverage counts listed responders who scored at least {READY_SCORE}/100 on a published drill in the last 90 days.</p>
        </div>
        <div className="fd-actions" role="group" aria-label="Readiness view">
          <button
            type="button"
            className={`fd-btn${view === 'table' ? ' fd-btn-primary' : ''}`}
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
          >
            Coverage table
          </button>
          <button
            type="button"
            className={`fd-btn${view === 'heatmaps' ? ' fd-btn-primary' : ''}`}
            aria-pressed={view === 'heatmaps'}
            onClick={() => setView('heatmaps')}
          >
            Risk heatmaps
          </button>
          <button
            type="button"
            className="fd-btn"
            onClick={exportReadinessCsv}
          >
            {exported ? 'CSV exported' : 'Export CSV'}
          </button>
        </div>
      </div>
      {view === 'heatmaps' ? (
        <ReadinessHeatmaps
          analytics={analytics}
          loading={analyticsLoading}
          error={analyticsError}
          onRetry={loadAnalytics}
          onOpenLibrary={onOpenLibrary}
        />
      ) : (
      <div className="fd-table-wrap">
        <table className="fd-table" aria-label="Service readiness">
        <thead>
          <tr>
            <th>Service</th>
            <th>Coverage · 90 days</th>
            <th>Last attempt</th>
            <th>Published drills</th>
            <th>
              <span className="fd-sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const sample = row.responders.some(p => p.isDemo) || row.publishedDrillIds.some(id => samples.has(id));
            const isOpen = Boolean(expanded[row.service]);
            return (
              <Fragment key={row.service}>
                <tr className="fd-service">
                  <th scope="row" id={`service-${index}`}>{row.service}
                    {sample && <div><span className="fd-pill fd-pill-info">Sample</span></div>}
                  </th>
                  <td>
                    {row.responderCount === 0 ? <span className="fd-id">No responders</span> : (
                    <div className="fd-coverage">
                      <span className={`fd-pill ${pillClass(row.drilledCount, row.responderCount)}`}>
                        {row.drilledCount} of {row.responderCount}
                      </span>
                      <span className="fd-meter" aria-hidden="true">
                        <span style={{ width: `${row.responderCount ? row.drilledCount / row.responderCount * 100 : 0}%` }} />
                      </span>
                    </div>)}
                  </td>
                  <td><span className="fd-mobile-label">Last attempt</span>{formatDate(row.lastDrillAt)}</td>
                  <td>
                    <span className="fd-mobile-label">Published drills</span>
                    {row.publishedDrillIds.length ? (
                      <button type="button" className="fd-btn fd-btn-link fd-service-link"
                        onClick={() => onOpenLibrary(row.service)} aria-label={`${row.publishedDrillIds.join(', ')} · View drills for ${row.service}`}>
                        {row.publishedDrillIds.join(', ')}
                      </button>
                    ) : 'None'}
                  </td>
                  <td className="fd-toggle">
                    <button
                      type="button"
                      className="fd-btn"
                      disabled={!row.responderCount}
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpanded((prev) => ({
                          ...prev,
                          [row.service]: !prev[row.service],
                        }))
                      }
                    >
                      {isOpen ? 'Hide responders' : 'Show responders'} <span className="fd-sr-only"> for {row.service}</span><Icon name="down" />
                    </button>
                  </td>
                </tr>
                {isOpen && (
                  <tr className="fd-responders">
                    <td colSpan={5} style={{ background: 'var(--fd-bg-subtle)' }}>
                      {row.responders.length === 0 ? (
                        <span style={{ color: 'var(--fd-text-subtle)', fontSize: 13 }}>
                          No responders recorded yet for this service.
                        </span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {row.responders.map((resp) => (
                            <span
                              key={resp.accountId}
                              className={`fd-pill ${
                                resp.drilled ? 'fd-pill-success' : 'fd-pill-info'
                              }`}
                            >
                              <span aria-hidden="true">{resp.drilled ? '✓' : '–'}</span>
                              {resp.displayName}
                              <span className="fd-sr-only">{resp.drilled ? 'Score target met' : 'No qualifying result'}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        </table>
      </div>
      )}

      <p style={{ margin: '12px 0 0', fontSize: 12.5, color: 'var(--fd-text-subtlest)' }}>
        {READINESS_SCOPE} A check mark means the score target was met. Last attempt includes all scores, including attempts by people outside this list. Sample rows are for training only.
      </p>
    </div>
  );
}
