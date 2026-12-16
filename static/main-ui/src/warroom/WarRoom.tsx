import { useEffect, useMemo, useRef, useState } from 'react';
import { applyChoice, startState } from '@shared/engine';
import type { Debrief, DrillChoice, DrillScenario, PlayState } from '@shared/types';
import { finishAttempt, startAttempt } from '../lib/api';
import { Icon } from '../Icon';
import { BlastMap } from './BlastMap';
import { DebriefPanel } from './DebriefPanel';
import { metricsForLog, stripClueTimestamp } from './metrics';
import { Sparkline } from './Sparkline';
import { submitMove } from './submitMove';

/** Marker at the head of a log line, so the three kinds of move are scannable. */
const LOG_GLYPH: Record<string, string> = {
  cascade_trap: '✖',
  root_fix: '✔',
  diagnostic: '›',
};

interface WarRoomProps {
  drills: DrillScenario[];
  selectedDrill: DrillScenario | null;
  loading: boolean;
  error?: string | null;
  canManage: boolean;
  demoBusy?: boolean;
  onSelectDrill: (drill: DrillScenario | null) => void;
  onLoadDemo: () => Promise<void>;
  onRetry?: () => Promise<void>;
  onAttemptFinished?: () => void;
  onProgressChange: (active: boolean) => void;
}

function formatClock(minutes: number): string {
  const mm = String(minutes).padStart(2, '0');
  return `${mm}:00`;
}

// Demo choices are authored in a predictable order. Rotate only the display
// order, keeping IDs (and positions on retries of the same node) stable.
function displayChoices(drill: DrillScenario, nodeId: string) {
  const choices = drill.nodes[nodeId].choices;
  if (drill.createdBy !== 'demo' || choices.length < 2) return choices;
  let seed = 0;
  for (const char of `${drill.drillId}:${nodeId}`) {
    seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  }
  const offset = seed % choices.length;
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}

export function WarRoom({
  drills,
  selectedDrill,
  loading,
  error: loadError,
  canManage,
  demoBusy = false,
  onSelectDrill,
  onLoadDemo,
  onRetry,
  onAttemptFinished,
  onProgressChange,
}: WarRoomProps) {
  const [playState, setPlayState] = useState<PlayState | null>(null);
  const [debrief, setDebrief] = useState<Debrief | null>(null);
  const [debriefError, setDebriefError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedChoiceIds, setRevealedChoiceIds] = useState<Record<string, boolean>>({});
  const [trapJolt, setTrapJolt] = useState(false);

  const [confirmExit, setConfirmExit] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const trapCountRef = useRef(0);
  const startRequestRef = useRef(0);

  const publishedDrills = useMemo(
    () => drills.filter((d) => d.status === 'published'),
    [drills],
  );

  const logEntries = playState?.log ?? [];
  const inProgress = logEntries.length > 0 && !debrief;

  useEffect(() => {
    onProgressChange(inProgress);
    return () => onProgressChange(false);
  }, [inProgress, onProgressChange]);

  /** Metric chips per log line, with the running series for each metric. */
  const logMetrics = useMemo(
    () => metricsForLog(logEntries.map((entry) => entry.message)),
    [logEntries],
  );

  // Newest line last, so keep the log scrolled to the bottom as it fills.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logEntries.length]);

  // Opening a drill from a scrolled Library must show its title, timer and preview banner.
  const atStart = logEntries.length === 0;
  useEffect(() => {
    const title = headingRef.current;
    if (loading || !atStart || !title?.getClientRects().length) return;
    if (document.activeElement === document.body) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [loading, atStart, selectedDrill?.drillId]);

  // Return keyboard users to the current decision after an action removes its button.
  useEffect(() => {
    if (!atStart && !busy && !confirmExit && !debriefError && document.activeElement === document.body) {
      promptRef.current?.focus();
    }
  }, [atStart, playState, busy, confirmExit, debriefError]);

  // One short jolt the moment a trap fires; the blast map pulses at the same time.
  useEffect(() => {
    const traps = playState?.trapsHit.length ?? 0;
    if (traps > trapCountRef.current) {
      setTrapJolt(true);
      const timer = setTimeout(() => setTrapJolt(false), 560);
      trapCountRef.current = traps;
      return () => clearTimeout(timer);
    }
    trapCountRef.current = traps;
    return undefined;
  }, [playState?.trapsHit.length]);

  async function beginDrill(drill: DrillScenario) {
    const reqId = ++startRequestRef.current;
    setBusy(true);
    setError(null);
    setDebrief(null);
    setDebriefError(null);
    setPlayState(null);
    setRevealedChoiceIds({});
    try {
      const initial = await startAttempt({ drillId: drill.drillId });
      if (startRequestRef.current !== reqId) return;
      setPlayState(initial);
    } catch (err) {
      if (startRequestRef.current !== reqId) return;
      setPlayState(null);
      setError(err instanceof Error ? err.message : 'Could not start this drill. Check your access and retry.');
    } finally {
      if (startRequestRef.current === reqId) setBusy(false);
    }
  }

  async function retryDebrief() {
    if (!selectedDrill || !playState || !playState.resolved || busy) return;
    setBusy(true);
    setDebriefError(null);
    try {
      const res = await finishAttempt({
        drillId: selectedDrill.drillId,
        state: playState,
      });
      setDebrief(res);
      onAttemptFinished?.();
    } catch (err) {
      setDebriefError(
        err instanceof Error ? err.message : 'Could not load debrief from backend.',
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!selectedDrill) {
      startRequestRef.current += 1;
      setPlayState(null);
      setDebrief(null);
      setDebriefError(null);
      return;
    }
    void beginDrill(selectedDrill);
  }, [selectedDrill?.drillId]);

  async function handleChoice(choice: DrillChoice) {
    if (!selectedDrill || !playState || playState.resolved || busy) return;
    if (playState.path.length >= 100) {
      setError('This attempt reached the 100-step limit. Restart to try again.');
      return;
    }
    setBusy(true);
    setError(null);
    setDebriefError(null);
    setRevealedChoiceIds((prev) => ({ ...prev, [choice.id]: true }));

    // Instant optimistic transition for responsive 1s blast map animation
    let optimistic: PlayState;
    try {
      optimistic = applyChoice(selectedDrill, playState, choice.id);
      setPlayState(optimistic);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid choice');
      setBusy(false);
      return;
    }

    const drillId = selectedDrill.drillId;
    const result = await submitMove(
      optimistic,
      // The shared engine is deterministic. Only finishAttempt writes and replays the path.
      undefined,
      (state) => finishAttempt({ drillId, state }),
    );
    setPlayState(result.state);
    setDebrief(result.debrief);
    setDebriefError(result.debriefError);
    if (result.syncError) setError(`Action sync warning: ${result.syncError}`);
    if (result.debrief) onAttemptFinished?.();
    setBusy(false);
  }

  if (loading) {
    return (
      <div className="wr-shell">
        <div className="fd-skeleton" style={{ height: 34, width: '55%', marginBottom: 16 }} />
        <div className="fd-skeleton" style={{ height: 220, width: '100%' }} />
      </div>
    );
  }

  if (!selectedDrill) {
    return (
      <div className="wr-shell">
        <div className="wr-header">
          <div>
            <div className="wr-kicker">War Room</div>
            <h2 className="wr-title" ref={headingRef} tabIndex={-1}>Choose a drill</h2>
          </div>
        </div>

        {publishedDrills.length === 0 ? (
          loadError ? (
            <div style={{ textAlign: 'center', padding: '28px 16px' }} role="alert">
              <p style={{ color: '#fca5a5', marginBottom: 16 }}>
                Could not load drills: {loadError}
              </p>
              {onRetry && (
                <button
                  type="button"
                  className="fd-btn"
                  onClick={() => void onRetry()}
                >
                  Retry
                </button>
              )}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '28px 16px' }}>
              <p style={{ color: '#94a3b8', marginBottom: 16 }}>
                {canManage ? 'No published drills yet. Load the sample outage drills or publish a draft from the Drill Library.'
                  : 'No published drills available. Ask a Jira administrator to publish a drill from an issue you can open.'}
              </p>
              {canManage && <button
                type="button"
                className="fd-btn fd-btn-primary"
                disabled={demoBusy}
                onClick={() => void onLoadDemo()}
              >
                {demoBusy ? 'Loading demo drills…' : 'Load Demo Drills'}
              </button>}
            </div>
          )
        ) : (
          <div className="fd-grid-3">
            {publishedDrills.map((drill) => (
              <div className="wr-picker-card" key={drill.drillId}>
                <div>
                  <div className="wr-kicker">
                    {drill.drillId} · {drill.serviceName} · <span className="fd-nowrap">{drill.alert.severity}</span>
                  </div>
                  <h3>{drill.title}</h3>
                  <p>{drill.alert.text}</p>
                </div>
                <div className="wr-picker-actions">
                  <span>
                    Target MTTR: {drill.targetMttrMinutes} min
                  </span>
                  <button
                    type="button"
                    className="fd-btn fd-btn-primary"
                    onClick={() => onSelectDrill(drill)}
                  >
                    Start drill <Icon name="arrow" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const currentNode =
    playState && playState.currentNodeId
      ? selectedDrill.nodes[playState.currentNodeId]
      : null;
  // Branches and loops mean the number of nodes isn't a player's step count.
  const decision = (playState?.path.length ?? 0) + 1;

  const lastTrapEntry = playState
    ? [...playState.log].reverse().find((e) => e.outcomeType === 'cascade_trap')
    : undefined;

  return (
    <div>
      {error && (
        <div className="fd-section-msg error" role="alert">
          <span>{error}</span>
          {playState ? (
            <button type="button" className="fd-btn" onClick={() => setError(null)}>Dismiss</button>
          ) : (
            <button type="button" className="fd-btn" disabled={busy} onClick={() => void beginDrill(selectedDrill)}>Retry</button>
          )}
        </div>
      )}

      <div className={`wr-shell${trapJolt ? ' wr-jolt' : ''}`}>
        {selectedDrill.status === 'draft' && (
          <div className="wr-preview-banner">
            <span>
              <strong>Draft preview:</strong> playing {selectedDrill.drillId} before publishing.
            </span>
            <button
              type="button"
              className="fd-btn"
              onClick={() => onSelectDrill(null)}
            >
              Exit preview
            </button>
          </div>
        )}

        <div className="wr-header">
          <div>
            <div className="wr-kicker">
              {selectedDrill.drillId} · {selectedDrill.serviceName} · Source {selectedDrill.sourceIncidentId}
            </div>
            <h2 className="wr-title" ref={headingRef} tabIndex={-1}>
              {selectedDrill.title}
            </h2>
          </div>

          <div className="wr-telemetry">
            {selectedDrill.status === 'published' && !playState?.resolved && (
              <button type="button" className="fd-btn" disabled={busy} onClick={() =>
                logEntries.length ? setConfirmExit(true) : onSelectDrill(null)
              }>Change drill</button>
            )}
            <div className="wr-clock-box">
              <div className="wr-kicker" style={{ marginBottom: 2 }}>
                SIMULATED TIME
              </div>
              <div className={`wr-clock${playState?.resolved ? ' resolved' : ''}`}>
                {formatClock(playState?.clockMinutes ?? 0)}
              </div>
            </div>
            <span
              className={`wr-trap-pill${
                (playState?.trapsHit.length ?? 0) > 0 ? ' has-traps' : ''
              }${trapJolt ? ' pulse' : ''}`}
              aria-live="polite"
            >
              {playState?.trapsHit.length ?? 0}{' '}
              {(playState?.trapsHit.length ?? 0) === 1 ? 'trap hit' : 'traps hit'}
            </span>
          </div>
        </div>

        {confirmExit && (
          <div className="wr-preview-banner" role="alert">
            <strong>Leave this drill? Your current attempt will be lost.</strong>
            <div className="fd-actions">
              <button className="fd-btn" type="button" onClick={() => setConfirmExit(false)}>Keep playing</button>
              <button className="fd-btn" type="button" onClick={() => onSelectDrill(null)}>Leave drill</button>
            </div>
          </div>
        )}

        {playState?.resolved && (
          <>
            <h3 ref={promptRef} tabIndex={-1} className="wr-resolved">
              <Icon name="check" />Outage resolved
            </h3>
            {debrief ? (
              <DebriefPanel
                drill={selectedDrill}
                debrief={debrief}
                onReplay={() => void beginDrill(selectedDrill)}
                onPickAnother={() => onSelectDrill(null)}
              />
            ) : debriefError ? (
              <div className="fd-section-msg error" role="alert">
                <span>Could not load debrief: {debriefError}</span>
                <button type="button" className="fd-btn" disabled={busy} onClick={() => void retryDebrief()}>
                  Retry debrief
                </button>
              </div>
            ) : (
              <p className="wr-pending" role="status">Loading your debrief…</p>
            )}
          </>
        )}

        <div className="wr-grid">
          <div>
            {!playState?.resolved && (
              <div className="wr-alert">
                <div className="wr-alert-meta">
                  <Icon name="warning" /> Alert · {selectedDrill.alert.severity} · {selectedDrill.alert.time}
                </div>
                <p className="wr-alert-text">{selectedDrill.alert.text}</p>
              </div>
            )}

            {!playState && error ? null : !playState ? (
              <div style={{ marginBottom: 16 }}>
                <div className="fd-skeleton" style={{ height: 22, width: '60%', marginBottom: 10 }} />
                <div className="fd-skeleton" style={{ height: 42, marginBottom: 8 }} />
                <div className="fd-skeleton" style={{ height: 42, marginBottom: 8 }} />
                <div className="fd-skeleton" style={{ height: 42 }} />
              </div>
            ) : currentNode && !playState.resolved ? (
              <>
                <div className="wr-progress">
                  <span>Decision {decision}</span>
                  {Array.from({ length: Math.min(decision, 8) }, (_, i) => <i key={i} className="filled" />)}
                </div>
                <h3 className="wr-step-label" ref={promptRef} tabIndex={-1}>{currentNode.prompt}</h3>
                <div className="wr-choices">
                  {displayChoices(selectedDrill, currentNode.nodeId).map((choice, index) => {
                    // A cost shown up front for diagnostics only would mark every trap with "?".
                    const showCost = Boolean(revealedChoiceIds[choice.id]);
                    const costLabel = showCost
                      ? `+${choice.timeCostMinutes} min`
                      : '?';
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        className="wr-choice-btn"
                        disabled={busy || confirmExit}
                        onClick={() => void handleChoice(choice)}
                      >
                        <span className="wr-choice-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
                        <span>{choice.label}</span>
                        <span className="wr-choice-cost">{costLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            <div className="wr-log-label wr-kicker">
              Incident log
              {playState && busy && !playState.resolved && <span role="status">Syncing move…</span>}
            </div>
            <div
              className="wr-log"
              aria-label="Incident clue log"
              tabIndex={0}
              role="log"
              aria-live="polite"
              ref={logRef}
            >
              {!playState || logEntries.length === 0 ? (
                <div className="wr-log-empty">
                  Clue log waiting for your first move…
                </div>
              ) : (
                logEntries.map((entry, idx) => {
                  const metrics = logMetrics[idx] ?? [];
                  return (
                    <div
                      key={`${entry.choiceId}-${idx}`}
                      className={`wr-log-line${
                        entry.outcomeType === 'cascade_trap'
                          ? ' trap'
                          : entry.outcomeType === 'root_fix'
                            ? ' fix'
                            : ''
                      }${idx === logEntries.length - 1 ? ' newest' : ''}`}
                    >
                      <span className="wr-log-time">[{formatClock(entry.clockAfter)}]</span>
                      <span className="wr-log-glyph" aria-hidden="true">
                        {LOG_GLYPH[entry.outcomeType] ?? '·'}
                      </span>
                      <span className="wr-log-msg">
                        {stripClueTimestamp(entry.message)}
                        {metrics.length > 0 && (
                          <span className="wr-metrics">
                            {metrics.map(({ metric, points }) => (
                              <span className="wr-metric" key={metric.key}>
                                <span className="wr-metric-label">{metric.label}</span>
                                <span className="wr-metric-value">{metric.display}</span>
                                <Sparkline
                                  points={points}
                                  label={metric.label}
                                  display={metric.display}
                                />
                                {points.length > 1 && (
                                  <span className="wr-metric-trend" aria-hidden="true">
                                    {points[points.length - 1] < points[0]
                                      ? '↓'
                                      : points[points.length - 1] > points[0]
                                        ? '↑'
                                        : '→'}
                                  </span>
                                )}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <BlastMap
            primaryService={selectedDrill.serviceName}
            services={selectedDrill.services}
            serviceStatus={
              playState?.serviceStatus ?? startState(selectedDrill).serviceStatus
            }
            lastBlastMessage={
              playState?.resolved
                ? 'All services recovered.'
                : lastTrapEntry
                  ? `Cascade triggered: ${lastTrapEntry.label}`
                  : null
            }
            recovered={Boolean(playState?.resolved)}
          />
        </div>
      </div>
    </div>
  );
}
