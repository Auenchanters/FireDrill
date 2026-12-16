import { Icon } from '../Icon';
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
    <div>
      <div className="fd-page-head">
        <div>
          <h2>Readiness per service</h2>
          <p>Responders who practised in the last 90 days · {rows.length} {rows.length === 1 ? 'service' : 'services'}</p>
        </div>
      </div>
      <div className="fd-table-wrap">
        <table className="fd-table" aria-label="Service readiness">
        <thead>
          <tr>
            <th>Service</th>
            <th>Drilled in 90 days</th>
            <th>Last drill</th>
            <th>Published drills</th>
            <th>
              <span className="fd-sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isOpen = Boolean(expanded[row.service]);
            return (
              <Fragment key={row.service}>
                <tr className="fd-service">
                  <th scope="row" id={`service-${index}`}>{row.service}</th>
                  <td>
                    <div className="fd-coverage">
                      <span className={`fd-pill ${pillClass(row.drilledCount, row.responderCount)}`}>
                        {row.drilledCount} of {row.responderCount}
                      </span>
                      <span className="fd-meter" aria-hidden="true">
                        <span style={{ width: `${row.responderCount ? row.drilledCount / row.responderCount * 100 : 0}%` }} />
                      </span>
                    </div>
                  </td>
                  <td><span className="fd-mobile-label">Last drill</span>{formatDate(row.lastDrillAt)}</td>
                  <td>
                    <span className="fd-mobile-label">Published drills</span>
                    {row.publishedDrillIds.join(', ') || 'None'}
                  </td>
                  <td className="fd-toggle">
                    <button
                      type="button"
                      className="fd-btn"
                      aria-expanded={isOpen}
                      aria-describedby={`service-${index}`}
                      onClick={() =>
                        setExpanded((prev) => ({
                          ...prev,
                          [row.service]: !prev[row.service],
                        }))
                      }
                    >
                      {isOpen ? 'Hide responders' : 'Show responders'} <Icon name="down" />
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
                              <span className="fd-sr-only">{resp.drilled ? 'Drilled' : 'Not yet drilled'}</span>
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
        Responders have resolved incidents for this service. A check mark means they practised in the last 90 days. FireDrill does not rank people.
      </p>
    </div>
  );
}
