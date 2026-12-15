import { Fragment, useState } from 'react';
import type { ServiceReadiness } from '@shared/types';

interface ReadinessTabProps {
  rows: ServiceReadiness[];
  loading: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function pillClass(drilled: number, total: number): string {
  if (total === 0 || drilled === 0) return 'fd-pill-danger';
  if (drilled >= total) return 'fd-pill-success';
  return 'fd-pill-warn';
}

export function ReadinessTab({ rows, loading, error, onRetry }: ReadinessTabProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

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
          Publish a drill (or load demo drills) to track per-service responder readiness over the last 90 days.
        </p>
      </div>
    );
  }

  return (
    <div className="fd-card">
      <h2 style={{ margin: '0 0 12px', fontSize: 17 }}>Readiness per service</h2>
      <div className="fd-table-wrap">
        <table className="fd-table">
        <thead>
          <tr>
            <th>Service</th>
            <th>Responders drilled (90d)</th>
            <th>Last drill</th>
            <th>Published drills</th>
            <th>
              <span className="fd-sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isOpen = Boolean(expanded[row.service]);
            return (
              <Fragment key={row.service}>
                <tr>
                  <td>
                    <strong>{row.service}</strong>
                  </td>
                  <td>
                    <span
                      className={`fd-pill ${pillClass(
                        row.drilledCount,
                        row.responderCount,
                      )}`}
                    >
                      {row.drilledCount} of {row.responderCount}
                    </span>
                  </td>
                  <td>{formatDate(row.lastDrillAt)}</td>
                  <td>
                    {row.publishedDrillIds.length > 0
                      ? row.publishedDrillIds.join(', ')
                      : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="fd-btn"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpanded((prev) => ({
                          ...prev,
                          [row.service]: !prev[row.service],
                        }))
                      }
                    >
                      {isOpen ? 'Hide responders' : 'Show responders'}
                    </button>
                  </td>
                </tr>
                {isOpen && (
                  <tr>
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
                              {resp.drilled ? '✓' : '–'} {resp.displayName}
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

      <p style={{ margin: '12px 0 0', fontSize: 12.5, color: 'var(--fd-text-subtlest)' }}>
        Responders = people who resolved this service&apos;s incidents (Teamwork Graph). Blame-free: no individual ranking or leaderboards.
      </p>
    </div>
  );
}
