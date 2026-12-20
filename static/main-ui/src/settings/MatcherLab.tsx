import { useEffect, useState } from 'react';
import { highlightTokens, type MatchExplanation } from '@shared/matcher';
import { listIncidentIssues, simulateMatch } from '../lib/api';
import type { SimulateMatchResponse } from '../lib/types';

export function ScoreWaterfall({ explanation }: { explanation: MatchExplanation }) {
  const { breakdown, result, matchedSpans } = explanation;
  const total = Math.max(1, breakdown.rawScore);
  const segs = [
    { key: 'text', label: 'Text similarity', pts: breakdown.textSimPoints, cls: 'fd-wf-text' },
    { key: 'clue', label: 'Clue boost', pts: breakdown.clueBoostPoints, cls: 'fd-wf-clue' },
    { key: 'svc', label: 'Service (+30)', pts: breakdown.serviceBonusPoints, cls: 'fd-wf-svc' },
    { key: 'err', label: 'Error token (+10)', pts: breakdown.errorTokenBonusPoints, cls: 'fd-wf-err' },
  ].filter((s) => s.pts > 0);

  return (
    <div className="fd-xray">
      <div
        className="fd-wf-bar"
        role="img"
        aria-label={`Score breakdown: ${segs.map((s) => `${s.label} ${s.pts}`).join(', ')}. Total ${result.score} of 100.`}
      >
        {segs.map((s) => (
          <span
            key={s.key}
            className={`fd-wf-seg ${s.cls}`}
            style={{ width: `${Math.max(4, Math.round((s.pts / Math.max(100, total)) * 100))}%` }}
            title={`${s.label}: +${s.pts}`}
          />
        ))}
      </div>
      <div className="fd-wf-legend">
        {segs.map((s) => (
          <span key={s.key} className="fd-wf-item">
            <span className={`fd-wf-dot ${s.cls}`} aria-hidden="true" />
            {s.label}: <strong>+{s.pts}</strong>
          </span>
        ))}
        <span className="fd-wf-item">
          Final: <strong>{result.score}/100</strong>
        </span>
      </div>
      {breakdown.cappedByInsufficientClues && (
        <p className="fd-help fd-cap-note" role="status">
          Capped at 29 — shared service name alone isn’t enough evidence ({breakdown.independentClueCount} independent symptom {breakdown.independentClueCount === 1 ? 'clue' : 'clues'}).
        </p>
      )}
      {breakdown.matchedErrorTokens.length > 0 && (
        <p className="fd-help">
          Matched error tokens: <code>{breakdown.matchedErrorTokens.join(', ')}</code>
        </p>
      )}
      {matchedSpans.length > 0 && (
        <div className="fd-snippets">
          {matchedSpans.map((span) => (
            <p key={span.field} className="fd-snippet">
              <span className="fd-snippet-label">{span.field}:</span>{' '}
              {highlightTokens(span.snippet, span.terms).map((part, idx) =>
                part.matched ? <mark key={idx}>{part.text}</mark> : <span key={idx}>{part.text}</span>,
              )}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

interface MatcherLabProps {
  threshold: number;
  demoMode: boolean;
}

export function MatcherLab({ threshold, demoMode }: MatcherLabProps) {
  const [symptom, setSymptom] = useState('');
  const [service, setService] = useState('');
  const [includeSamples, setIncludeSamples] = useState(demoMode);
  useEffect(() => {
    setIncludeSamples(demoMode);
  }, [demoMode]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SimulateMatchResponse | null>(null);

  async function runDryRun(overrideSymptom?: string, overrideService?: string) {
    const query = (overrideSymptom ?? symptom).trim();
    if (!query) {
      setError('Paste an error message or outage symptom to test matching.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await simulateMatch({
        symptom: query,
        ...(overrideService ?? service).trim() ? { service: (overrideService ?? service).trim() } : {},
        includeSamples: demoMode && includeSamples,
        limit: 5,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run match simulation.');
    } finally {
      setBusy(false);
    }
  }

  async function fillSampleLog() {
    setError(null);
    try {
      const issues = await listIncidentIssues();
      const first = issues[0];
      const text = first
        ? first.summary.replace(/^Sample incident\s*·\s*/i, '')
        : 'RedisTimeoutError connection pool exhausted latency spike after retry storm';
      setSymptom(text);
      if (demoMode) setIncludeSamples(true);
      await runDryRun(text, service);
    } catch {
      const fallback = 'RedisTimeoutError connection pool exhausted latency spike after retry storm';
      setSymptom(fallback);
      await runDryRun(fallback, service);
    }
  }

  const dist = result?.corpusDistribution ?? [];
  const maxCount = Math.max(1, ...dist.map((d) => d.qualifyingCount));
  const svgW = 320;
  const svgH = 74;
  const markerX = 16 + ((Math.max(40, Math.min(90, threshold)) - 40) / 50) * (svgW - 32);

  return (
    <section className="fd-card fd-matcher-lab" aria-label="Matcher lab">
      <h3>Matcher lab (dry run)</h3>
      <p className="fd-help">
        Test any error log or symptom against visible past incidents. Drag the threshold slider above to preview which incidents would trigger a comment—no Jira writes are made.
      </p>

      <div className="fd-lab-inputs">
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontWeight: 600, fontSize: 13 }}>Error or symptom text</span>
          <textarea
            className="fd-input fd-textarea"
            rows={3}
            maxLength={4000}
            placeholder="Paste an alert, stack trace, or incident summary…"
            value={symptom}
            disabled={busy}
            onChange={(e) => setSymptom(e.target.value)}
          />
        </label>
        <div className="fd-fields">
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>Component / service (optional)</span>
            <input
              type="text"
              className="fd-input"
              maxLength={100}
              placeholder="e.g. checkout-api"
              value={service}
              disabled={busy}
              onChange={(e) => setService(e.target.value)}
            />
          </label>
          {demoMode && (
            <label className="fd-toggle-comments" style={{ alignSelf: 'end', marginBottom: 4 }}>
              <input
                type="checkbox"
                checked={includeSamples}
                disabled={busy}
                onChange={(e) => setIncludeSamples(e.target.checked)}
              />
              Include loaded sample incidents
            </label>
          )}
        </div>
        <div className="fd-actions">
          <button
            type="button"
            className="fd-btn fd-btn-primary"
            disabled={busy || !symptom.trim()}
            onClick={() => void runDryRun()}
          >
            {busy ? 'Evaluating…' : 'Run dry-run'}
          </button>
          <button type="button" className="fd-btn" disabled={busy} onClick={() => void fillSampleLog()}>
            Try sample log
          </button>
        </div>
      </div>

      {busy && (
        <div style={{ marginTop: 12 }}>
          <div className="fd-skeleton" style={{ height: 64 }} />
        </div>
      )}

      {error && (
        <div className="fd-section-msg error" role="alert" style={{ marginTop: 12 }}>
          <span>{error}</span>
          <button type="button" className="fd-btn" onClick={() => void runDryRun()}>
            Retry
          </button>
        </div>
      )}

      {!busy && result && (
        <div className="fd-lab-results">
          <div className="fd-lab-meta" role="status">
            <span>
              Checked {result.memoryCount} visible {result.memoryCount === 1 ? 'incident' : 'incidents'}
              {result.isSampleOnly ? ' (sample data only)' : ''}.
            </span>
            <span>Active threshold: <strong>{threshold}/100</strong></span>
          </div>

          {dist.length > 0 && (
            <div className="fd-curve-wrap">
              <div className="fd-help">Threshold impact curve (40–90)</div>
              <svg
                className="fd-curve-svg"
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={`Matches qualifying across thresholds 40 to 90. Current threshold ${threshold}.`}
              >
                {dist.map((pt, idx) => {
                  const barW = Math.floor((svgW - 32) / dist.length) - 4;
                  const x = 16 + idx * ((svgW - 32) / dist.length) + 2;
                  const h = Math.max(2, Math.round((pt.qualifyingCount / maxCount) * (svgH - 26)));
                  const y = svgH - 18 - h;
                  const active = pt.threshold >= threshold;
                  return (
                    <g key={pt.threshold}>
                      <title>{`Threshold ${pt.threshold}: ${pt.qualifyingCount} qualifying`}</title>
                      <rect
                        x={x}
                        y={y}
                        width={Math.max(6, barW)}
                        height={h}
                        rx={2}
                        className={active ? 'fd-curve-bar active' : 'fd-curve-bar'}
                      />
                    </g>
                  );
                })}
                <line x1={markerX} y1={4} x2={markerX} y2={svgH - 16} className="fd-curve-marker" />
                <text x={16} y={svgH - 4} className="fd-curve-axis">40</text>
                <text x={svgW / 2} y={svgH - 4} textAnchor="middle" className="fd-curve-axis">65</text>
                <text x={svgW - 16} y={svgH - 4} textAnchor="end" className="fd-curve-axis">90</text>
              </svg>
            </div>
          )}

          {result.matches.length === 0 ? (
            <p className="fd-help" style={{ marginTop: 8 }}>
              No candidate incidents scored above 0 for this input.
            </p>
          ) : (
            <div className="fd-lab-list">
              {result.matches.map((exp) => {
                const qualifies = exp.result.score >= threshold;
                return (
                  <article className="fd-lab-item" key={exp.result.incidentId}>
                    <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <strong>{exp.result.incidentId}</strong> · {exp.result.title}{' '}
                        <span className="fd-id">({exp.result.service})</span>
                      </div>
                      <span className={`fd-pill ${qualifies ? 'fd-pill-success' : 'fd-pill-info'}`}>
                        {qualifies ? 'Would comment' : 'Below threshold'} · {exp.result.score}/100
                      </span>
                    </div>
                    <ScoreWaterfall explanation={exp} />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
