import { Suspense, lazy, useEffect, useState } from 'react';
import { READY_SCORE } from '@shared/score';
import { STRONG_MATCH_SCORE, usableMatches } from '@shared/format';
import type { MatchExplanation } from '@shared/matcher';
import type { DrillScenario, MatchResult, ServiceReadiness } from '@shared/types';
import { Icon } from '../Icon';
import { SourceLink } from '../SourceLinks';
import { draftDrillFromIncident, getDrill, getIssueMatch, getReadiness, getSettings, isRunningInForge, submitFeedback } from '../lib/api';
import { ScoreWaterfall } from '../settings/MatcherLab';

// Keep the initial jira:issuePanel payload featherweight: load WarRoom (and its lazy BlenderGraph) only on demand.
const EmbeddedWarRoom = lazy(async () => {
  const [{ LazyMotion, MotionConfig, domAnimation }, { WarRoom }] = await Promise.all([
    import('motion/react'),
    import('../warroom/WarRoom'),
  ]);
  return {
    default: function EmbeddedWarRoomInner(props: React.ComponentProps<typeof WarRoom>) {
      return (
        <MotionConfig reducedMotion="user">
          <LazyMotion features={domAnimation}>
            <WarRoom {...props} />
          </LazyMotion>
        </MotionConfig>
      );
    },
  };
});

function initials(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function Reference({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  return (
    <span className="fd-reference">
      <button
        type="button"
        className="fd-btn fd-btn-link"
        aria-label={`Copy ${label} ${value}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
          } catch {
            setManual(true);
          }
        }}
      >
        <Icon name={copied ? 'check' : 'copy'} size={13} />
        {value}
      </button>
      {copied && <span role="status">Copied</span>}
      {manual && (
        <input
          autoFocus
          readOnly
          aria-label={label}
          onFocus={(e) => e.target.select()}
          value={value}
          className="fd-input"
        />
      )}
    </span>
  );
}

interface IssuePanelProps {
  issueKey: string;
}

export function IssuePanel({ issueKey }: IssuePanelProps) {
  const [exercise, setExercise] = useState<DrillScenario | null>(null);
  const [linkedPage, setLinkedPage] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [drillError, setDrillError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isIncident, setIsIncident] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState('');
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [explanations, setExplanations] = useState<MatchExplanation[]>([]);
  const [readiness, setReadiness] = useState<ServiceReadiness | null>(null);
  const [draftMsg, setDraftMsg] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [savedDrill, setSavedDrill] = useState<Pick<DrillScenario, 'drillId' | 'status'> | null>(null);
  const [isResolved, setIsResolved] = useState(false);
  const [readinessError, setReadinessError] = useState(false);
  const [readinessRequest, setReadinessRequest] = useState(0);
  const [canManage, setCanManage] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  const [matchVote, setMatchVote] = useState<Record<string, 'helpful' | 'wrong_match'>>({});
  const [matchVoteBusy, setMatchVoteBusy] = useState(false);
  // How this site marks incidents, so the hint names the right label (Settings can change it).
  const [marker, setMarker] = useState({ label: 'incident', issueType: '' });

  async function load() {
    setLoading(true);
    setDraftMsg(null);
    setDrillError(false);
    setError(null);
    try {
      const [res, settings] = await Promise.all([getIssueMatch({ issueKey }), getSettings().catch(() => null)]);
      if (savedDrill) {
        const saved =
          settings?.canManage && res.isIncident
            ? await getDrill({ drillId: savedDrill.drillId }).catch(() => null)
            : null;
        setSavedDrill(
          saved && saved.status !== 'retired' && saved.sourceIncidentId === issueKey
            ? { drillId: saved.drillId, status: saved.status }
            : null,
        );
      }
      setCanManage(settings?.canManage === true);
      setIsResolved(res.isResolved === true);
      setIsIncident(res.isIncident);
      const usable = usableMatches(res.matches);
      setSelectedMatch('');
      setMatches(usable);
      setExplanations(res.explanations ?? []);
      if (!res.isIncident) {
        if (settings) {
          setMarker({
            label: settings.incidentLabel || 'incident',
            issueType: settings.issueTypeExists ? settings.incidentIssueType : '',
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not inspect this issue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [issueKey]);

  // Responder information is secondary. A slow lookup must not delay the verified fix.
  const preview = (import.meta.env.DEV || import.meta.env.MODE === 'preview') && !isRunningInForge();
  const best = matches.find((m) => m.incidentId === selectedMatch) ?? matches[0];
  const bestExplanation = best
    ? explanations.find((e) => e.result.incidentId === best.incidentId)
    : undefined;
  const service = !loading && !error && isIncident ? best?.service : undefined;

  useEffect(() => {
    let current = true;
    setReadiness(null);
    setReadinessError(false);
    if (service) {
      void getReadiness({ service })
        .then((rows) => {
          if (!current) return;
          const row = rows[0];
          // Keep sample contacts out of a Jira incident even when no assignees were found.
          if (!row || (!preview && row.responders.some((r) => r.isDemo))) {
            setReadiness({
              service,
              responders: [],
              responderCount: 0,
              drilledCount: 0,
              lastDrillAt: null,
              publishedDrillIds: [],
            });
          } else {
            setReadiness(row);
          }
        })
        .catch(() => {
          if (current) setReadinessError(true);
        });
    }
    return () => {
      current = false;
    };
  }, [service, readinessRequest, preview]);

  async function handleTurnIntoDrill() {
    setDraftBusy(true);
    setDraftMsg(null);
    try {
      const res = await draftDrillFromIncident({ issueKey });
      if (res.ok) setSavedDrill({ drillId: res.drillId, status: 'draft' });
      setDraftMsg(
        res.ok
          ? {
              tone: 'info',
              text: `Draft ${res.drillId} saved for ${res.serviceName}. Review and publish it in FireDrill’s drill library.`,
            }
          : { tone: 'error', text: `No draft saved:\n${res.errors.map((e) => `• ${e}`).join('\n')}` },
      );
    } catch (err) {
      setDraftMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Could not draft a drill.' });
    } finally {
      setDraftBusy(false);
    }
  }

  const relatedId = best?.drillId;
  useEffect(() => {
    let current = true;
    setLinkedPage(null);
    if (relatedId && !preview && !loading) {
      void getDrill({ drillId: relatedId })
        .then((d) => {
          if (current && d.sourcePageId) setLinkedPage(d.sourcePageId);
        })
        .catch(() => {
          /* The panel can still show the reader's Jira match. */
        });
    }
    return () => {
      current = false;
    };
  }, [relatedId, preview, loading]);

  async function openExercise(drillId: string, expected: DrillScenario['status'] = 'published') {
    setOpening(true);
    setDrillError(false);
    try {
      const drill = await getDrill({ drillId });
      if (drill.status === 'retired') throw new Error();
      if (drill.status !== expected) {
        if (drill.status === 'published' && savedDrill?.drillId === drillId) {
          setSavedDrill({ drillId, status: 'published' });
          setDraftMsg({ tone: 'info', text: 'This draft has been published. Start the drill to record a result.' });
          return;
        }
        throw new Error();
      }
      setExercise(drill);
    } catch {
      if (savedDrill?.drillId === drillId) {
        setSavedDrill(null);
        setDraftMsg(null);
      }
      setDrillError(true);
    } finally {
      setOpening(false);
    }
  }

  if (exercise) {
    return (
      <div className="fd-app fd-issue">
        <Suspense fallback={<div className="fd-skeleton" style={{ height: 220 }} />}>
          <EmbeddedWarRoom
            drills={[exercise]}
            selectedDrill={exercise}
            canManage={false}
            embedded
            loading={false}
            onSelectDrill={setExercise}
            onLoadDemo={async () => {}}
            onProgressChange={() => {}}
            onAttemptFinished={() => setReadinessRequest((n) => n + 1)}
          />
        </Suspense>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="fd-app" style={{ padding: 12 }}>
        <div className="fd-skeleton" style={{ height: 92 }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="fd-app" style={{ padding: 12 }}>
        <div className="fd-section-msg error" role="alert">
          <span>{error}</span>
          <button type="button" className="fd-btn" onClick={() => void load()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!isIncident) {
    return (
      <div className="fd-app" style={{ padding: 12 }}>
        <div className="fd-card">
          FireDrill shows matches on incidents. Add the label <code>{marker.label}</code>
          {marker.issueType ? <> or use the {marker.issueType} issue type</> : null} to use it here.
        </div>
      </div>
    );
  }

  const tied = matches.length > 1 && matches[0].score === matches[1].score;

  return (
    <div className="fd-app fd-issue">
      {preview && (
        <div className="fd-section-msg info">
          Sample data · Training only. Do not apply these steps to a live incident.
        </div>
      )}
      {drillError && (
        <p className="fd-section-msg error" role="alert">
          This drill is unavailable. Refresh to check for a replacement.
        </p>
      )}
      {draftMsg && (
        <div className={`fd-section-msg ${draftMsg.tone}`} role={draftMsg.tone === 'error' ? 'alert' : 'status'}>
          <span style={{ whiteSpace: 'pre-wrap' }}>{draftMsg.text}</span>
          <button type="button" className="fd-btn" onClick={() => setDraftMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="fd-card">
        {matches.length > 1 && (
          <div className="fd-alternatives">
            {tied && (
              <p className="fd-help" role="status">
                Several incidents have the same top score. Compare their symptoms before using a resolution.
              </p>
            )}
            <label>
              Compare related incidents
              <select
                className="fd-select"
                value={best.incidentId}
                disabled={opening}
                onChange={(e) => {
                  setSelectedMatch(e.target.value);
                  setDrillError(false);
                }}
              >
                {matches.map((m) => (
                  <option key={m.incidentId} value={m.incidentId}>
                    {m.incidentId} · {m.score}/100 · {m.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {best ? (
          <>
            <div className="fd-actions">
              <span className="fd-pill fd-pill-info fd-match-score">
                {best.score >= STRONG_MATCH_SCORE ? 'Similar incident' : 'Possible match'} · {best.score}/100
              </span>
              {!preview && (
                <SourceLink
                  target={{ kind: 'issue', issueKey: best.incidentId }}
                  label="Open in Jira"
                  reference={best.incidentId}
                />
              )}
              <Reference key={best.incidentId} label="source issue" value={best.incidentId} />
            </div>
            <h2>{best.title}</h2>
            <p className="fd-id">{best.service}</p>
            <p className="fd-help">
              The score measures text similarity. Check the symptoms and current runbook before acting.
            </p>
            {best.matchedTerms.length > 0 && <p>Shared terms · {best.matchedTerms.join(', ')}</p>}
            {bestExplanation && (
              <details className="fd-xray-details">
                <summary>Why this matched ({best.score}/100)</summary>
                <ScoreWaterfall explanation={bestExplanation} />
              </details>
            )}

            {best.trap && (
              <div className="fd-guidance fd-avoid">
                <strong>
                  <Icon name="warning" size={14} />
                  What made it worse
                </strong>
                <p>{best.trap}</p>
              </div>
            )}
            <div className="fd-guidance fd-fix">
              <strong>
                <Icon name="checkCircle" size={14} />
                Previous resolution
              </strong>
              <p>{best.verifiedFix || 'No resolution recorded for this incident.'}</p>
              {best.runbookRef && (
                <p>
                  Runbook <Reference label="runbook" value={best.runbookRef} />
                </p>
              )}
            </div>
            {best.drillId && (
              <div className="fd-actions" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="fd-btn"
                  disabled={opening || draftBusy}
                  onClick={() => void openExercise(best.drillId!)}
                >
                  {opening ? 'Opening…' : 'Start related drill'}
                </button>
                <Reference label="drill" value={best.drillId} />
                {linkedPage && (
                  <SourceLink
                    target={{ kind: 'postmortem', drillId: best.drillId }}
                    label="Open incident review"
                    reference={linkedPage}
                  />
                )}
                {!preview && best.runbookRef && (
                  <SourceLink
                    target={{ kind: 'runbook', drillId: best.drillId }}
                    label="Open runbook"
                    reference={best.runbookRef}
                  />
                )}
              </div>
            )}
            <div className="fd-actions fd-match-feedback" role="group" aria-label="Match feedback">
              <span className="fd-help" style={{ margin: 0 }}>Was this match helpful?</span>
              <button
                type="button"
                className={`fd-btn${matchVote[best.incidentId] === 'helpful' ? ' fd-btn-primary' : ''}`}
                disabled={matchVoteBusy}
                aria-pressed={matchVote[best.incidentId] === 'helpful'}
                onClick={async () => {
                  setMatchVoteBusy(true);
                  try {
                    await submitFeedback({ targetKind: 'match', targetId: best.incidentId, vote: 1, reason: 'helpful' });
                    setMatchVote((prev) => ({ ...prev, [best.incidentId]: 'helpful' }));
                  } catch { /* non-fatal */ } finally {
                    setMatchVoteBusy(false);
                  }
                }}
              >
                Helped
              </button>
              <button
                type="button"
                className={`fd-btn${matchVote[best.incidentId] === 'wrong_match' ? ' fd-btn-danger' : ''}`}
                disabled={matchVoteBusy}
                aria-pressed={matchVote[best.incidentId] === 'wrong_match'}
                onClick={async () => {
                  setMatchVoteBusy(true);
                  try {
                    await submitFeedback({ targetKind: 'match', targetId: best.incidentId, vote: -1, reason: 'wrong_match' });
                    setMatchVote((prev) => ({ ...prev, [best.incidentId]: 'wrong_match' }));
                  } catch { /* non-fatal */ } finally {
                    setMatchVoteBusy(false);
                  }
                }}
              >
                Wrong match
              </button>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            No matching past incident yet for <strong>{issueKey}</strong>.
          </div>
        )}

        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canManage && !isResolved && (
            <p className="fd-help">
              Move {issueKey} to Done in Jira before drafting, or choose a resolved incident in the drill library.
            </p>
          )}
          {canManage && savedDrill && (
            <>
              <button
                type="button"
                className="fd-btn"
                disabled={opening || draftBusy}
                onClick={() => void openExercise(savedDrill.drillId, savedDrill.status)}
              >
                {savedDrill.status === 'draft' ? 'Preview saved draft' : 'Start published drill'}
              </button>
              <Reference label={savedDrill.status === 'draft' ? 'draft' : 'drill'} value={savedDrill.drillId} />
            </>
          )}
          {canManage && isResolved && savedDrill?.status !== 'draft' && (
            <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={draftBusy || opening}
              onClick={() => void handleTurnIntoDrill()}
            >
              {draftBusy ? 'Drafting…' : `Create draft from ${issueKey}`}
            </button>
          )}
          <button type="button" className="fd-btn" disabled={draftBusy || opening} onClick={() => void load()}>
            <Icon name="refresh" size={14} /> Refresh
          </button>
        </div>
      </div>

      {readinessError && (
        <div className="fd-section-msg error" role="alert">
          <span>Could not load responders.</span>
          <button type="button" className="fd-btn" onClick={() => setReadinessRequest((n) => n + 1)}>
            Retry responders
          </button>
        </div>
      )}
      {service && !readiness && !readinessError && <p role="status">Loading responders…</p>}
      {readiness && (
        <div className="fd-card">
          <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
            Responders for <span className="fd-id">{readiness.service}</span>
            {readiness.responderCount > 0 && (
              <p className="fd-help" style={{ margin: '4px 0 8px' }}>
                {readiness.drilledCount} of {readiness.responderCount} scored {READY_SCORE}+ in the last 90 days. Contacts are based on incident assignments.
              </p>
            )}
          </div>
          {readiness.responders.length === 0 && <p>No responders recorded for this service.</p>}
          <div className="fd-responder-grid">
            {readiness.responders.map((r) => (
              <span
                key={r.accountId}
                className={`fd-responder-chip ${r.drilled ? 'drilled' : 'pending'}`}
              >
                <span className="fd-monogram" aria-hidden="true">
                  {initials(r.displayName)}
                </span>
                <span>{r.displayName}</span>
                <span aria-hidden="true">{r.drilled ? '✓' : '–'}</span>
                <span className="fd-sr-only">{r.drilled ? 'Score target met' : 'No qualifying result'}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
