import { useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { mutateScenario } from '@shared/mutator';
import { isCustomDrill, sampleSource } from '@shared/provenance';
import { applyChoice, startState } from '@shared/engine';
import { scoreAttempt } from '@shared/score';
import type { Debrief, DrillChoice, DrillScenario, PlayState } from '@shared/types';
import { finishAttempt, startAttempt } from '../lib/api';
import { Icon } from '../Icon';
import { BlastMap } from './BlastMap';
import { DebriefPanel } from './DebriefPanel';
import { MiniTopology } from './MiniTopology';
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
  embedded?: boolean;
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
  embedded = false,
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
  const [confirmExit, setConfirmExit] = useState(false);
  const [hardMode, setHardMode] = useState(false);
  const [mutationSeed, setMutationSeed] = useState(() => Math.floor(Date.now() % 100000) || 42);
  const [decisionSeconds, setDecisionSeconds] = useState(90);
  const [thinkFirst, setThinkFirst] = useState(false);
  const [hypothesisDraft, setHypothesisDraft] = useState('');
  const [committedHypothesis, setCommittedHypothesis] = useState<string | null>(null);
  const [hypothesisRevealed, setHypothesisRevealed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const startRequestRef = useRef(0);
  const attemptKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const publishedDrills = useMemo(
    () => drills.filter((d) => d.status === 'published'),
    [drills],
  );

  const mutated = useMemo(() => {
    if (!selectedDrill || !hardMode) return null;
    return mutateScenario(selectedDrill, mutationSeed, { hardMode: true });
  }, [selectedDrill, hardMode, mutationSeed]);
  const activeDrill = mutated?.scenario ?? selectedDrill;

  const logEntries = playState?.log ?? [];
  const atStart = logEntries.length === 0;
  const inProgress = logEntries.length > 0 && !debrief;

  // Advisory wall-clock decision countdown in Hard Mode (pauses when hidden, off under reduced motion).
  useEffect(() => {
    setDecisionSeconds(90);
  }, [logEntries.length, activeDrill?.drillId, hardMode]);

  useEffect(() => {
    if (!hardMode || !activeDrill || !playState || playState.resolved) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setDecisionSeconds((sec) => (sec > 0 ? sec - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hardMode, activeDrill, playState]);

  // Keyboard shortcuts (FX-023): keys 1–4 pick choices, 'r' replays on debrief.
  // Ignored when typing inside inputs/textareas/selects or while a dialog is open.
  const displayedNodeChoices = useMemo(() => {
    if (!activeDrill || !playState?.currentNodeId || playState.resolved) return [];
    const node = activeDrill.nodes[playState.currentNodeId];
    if (!node) return [];
    return hardMode ? node.choices : displayChoices(activeDrill, node.nodeId);
  }, [activeDrill, playState?.currentNodeId, playState?.resolved, hardMode]);

  useEffect(() => {
    if (!selectedDrill || !playState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target?.isContentEditable || document.querySelector('dialog[open]')) return;

      if (playState.resolved && debrief && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        setHardMode(false);
        void beginDrill(selectedDrill);
        return;
      }
      if (!playState.resolved && !busy && !confirmExit && !(thinkFirst && atStart && !hypothesisRevealed)) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < displayedNodeChoices.length) {
          e.preventDefault();
          void handleChoice(displayedNodeChoices[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrill, playState, debrief, busy, confirmExit, thinkFirst, atStart, hypothesisRevealed, displayedNodeChoices]);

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

  async function beginDrill(drill: DrillScenario) {
    const reqId = ++startRequestRef.current;
    attemptKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    setBusy(true);
    setError(null);
    setDebrief(null);
    setDebriefError(null);
    setPlayState(null);
    setHypothesisDraft('');
    setCommittedHypothesis(null);
    setHypothesisRevealed(false);
    setDecisionSeconds(90);
    // The start state is deterministic (shared engine), so the drill opens instantly.
    // The server check runs in the background and only matters if access was lost;
    // finishAttempt replays the full path on the server either way.
    let local: PlayState | null = null;
    try {
      local = startState(drill);
    } catch {
      local = null;
    }
    if (local) {
      setPlayState(local);
      setBusy(false);
    }
    try {
      const initial = await startAttempt({ drillId: drill.drillId });
      if (startRequestRef.current !== reqId) return;
      if (!local) setPlayState(initial);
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
        preview: selectedDrill.status === 'draft',
        drillId: selectedDrill.drillId,
        state: playState,
        attemptKey: attemptKeyRef.current,
      });
      setDebrief(res);
      onAttemptFinished?.();
    } catch (err) {
      setDebriefError(
        err instanceof Error ? err.message : 'Could not load the drill results.',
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

    // Apply locally against the active (possibly mutated) scenario; choice IDs & scoring stay identical.
    let optimistic: PlayState;
    try {
      optimistic = applyChoice(activeDrill ?? selectedDrill, playState, choice.id);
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
      (state) => finishAttempt({
        drillId,
        state,
        preview: selectedDrill.status === 'draft',
        attemptKey: attemptKeyRef.current,
      }),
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
        <div className="fd-skeleton" style={{ height: 260, width: '100%' }} />
      </div>
    );
  }

  if (!selectedDrill) {
    return (
      <div className="wr-shell">
        <div className="wr-header">
          <div>
            <div className="wr-kicker">Incident simulation</div>
            <h2 className="wr-title" ref={headingRef} tabIndex={-1}>Choose a drill</h2>
          </div>
          <div className="wr-mode-toggles">
            <label className="wr-mode-toggle">
              <input
                type="checkbox"
                checked={hardMode}
                onChange={(e) => {
                  setHardMode(e.target.checked);
                  setMutationSeed((s) => s + 17);
                }}
              />
              Hard mode (mutated)
            </label>
            <label className="wr-mode-toggle">
              <input
                type="checkbox"
                checked={thinkFirst}
                onChange={(e) => setThinkFirst(e.target.checked)}
              />
              Think first (hypothesis)
            </label>
          </div>
        </div>

        {publishedDrills.length === 0 ? (
          loadError ? (
            <div style={{ textAlign: 'center', padding: '28px 16px' }} role="alert">
              <p style={{ color: 'var(--fd-danger-text)', marginBottom: 16 }}>
                Could not load drills: {loadError}
              </p>
              {onRetry && (
                <button
                  type="button"
                  className="fd-btn"
                  onClick={() => void onRetry()}
                >
                  Refresh status
                </button>
              )}
            </div>
          ) : (
            <div className="fd-empty">
              <p style={{ marginBottom: 16 }}>
                {canManage
                  ? 'No published drills yet. Publish a draft in the drill library or load sample drills for everyone on this site.'
                  : 'No published drills available. Ask a Jira administrator to publish a drill from an issue you can open.'}
              </p>
              {canManage && (
                <button
                  type="button"
                  className="fd-btn fd-btn-primary"
                  disabled={demoBusy}
                  onClick={() => void onLoadDemo()}
                >
                  {demoBusy ? 'Loading samples…' : 'Load sample drills'}
                </button>
              )}
            </div>
          )
        ) : (
          <div className="fd-grid-3">
            {publishedDrills.map((drill, idx) => (
              <m.div
                className="wr-picker-card"
                key={drill.drillId}
                initial={{ y: 8 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.18), ease: [0.24, 1, 0.4, 1] }}
              >
                <div>
                  <MiniTopology
                    primaryService={drill.serviceName}
                    services={drill.services}
                    initialDegraded={drill.initialDegraded}
                  />
                  <div className="wr-kicker" style={{ marginTop: 12 }}>
                    {isCustomDrill(drill) ? 'Custom · ' : sampleSource(drill) ? 'Sample · ' : ''}{drill.drillId} · {drill.serviceName} · <span className="fd-nowrap">{drill.alert.severity}</span>
                  </div>
                  <h3>{drill.title}</h3>
                  <p>{drill.alert.text}</p>
                </div>
                <div className="wr-picker-actions">
                  <span>
                    Recovery target {drill.targetMttrMinutes} min
                  </span>
                  <button
                    type="button"
                    className="fd-btn fd-btn-primary"
                    onClick={() => onSelectDrill(drill)}
                  >
                    Start drill <span className="fd-sr-only"> · {drill.title} ({drill.drillId})</span>
                    <Icon name="arrow" size={15} />
                  </button>
                </div>
              </m.div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const displayDrill = activeDrill ?? selectedDrill;
  const currentNode =
    playState && playState.currentNodeId
      ? displayDrill.nodes[playState.currentNodeId]
      : null;
  const showHypothesisGate = thinkFirst && atStart && !hypothesisRevealed && Boolean(currentNode);
  const rawServiceStatus = playState?.serviceStatus ?? startState(displayDrill).serviceStatus;
  // Fog-of-war in Hard Mode hides secondary degraded services until the first diagnostic step.
  const effectiveServiceStatus = (() => {
    if (!mutated?.hiddenDegraded.length || logEntries.length > 0 || playState?.resolved) {
      return rawServiceStatus;
    }
    const masked = { ...rawServiceStatus };
    for (const svc of mutated.hiddenDegraded) {
      if (masked[svc] === 'degraded') masked[svc] = 'healthy';
    }
    return masked;
  })();
  // Branches and loops mean the number of nodes isn't a player's step count.
  const decision = (playState?.path.length ?? 0) + 1;

  const lastTrapEntry = playState
    ? [...playState.log].reverse().find((e) => e.outcomeType === 'cascade_trap')
    : undefined;

  const elapsedMin = playState?.clockMinutes ?? 0;
  const targetMin = Math.max(1, selectedDrill.targetMttrMinutes);
  const ratio = elapsedMin / targetMin;
  // Same deterministic scoring the server replays: shown at once while the debrief loads.
  let provisional: { score: number; band: string } | null = null;
  if (playState?.resolved && !debrief && !debriefError && selectedDrill) {
    try {
      provisional = scoreAttempt(selectedDrill, playState);
    } catch {
      provisional = null;
    }
  }
  const fillScale = Math.min(1, Math.max(0.02, ratio));
  const mttrTone = ratio > 1 ? ' over' : ratio >= 0.8 ? ' warn' : '';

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

      <div className="wr-shell">
        {selectedDrill.status === 'draft' && (
          <div className="wr-preview-banner">
            <span>
              <strong>Draft preview:</strong> {selectedDrill.drillId} · Results are excluded from readiness.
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
              {isCustomDrill(displayDrill) ? 'Custom simulation' : sampleSource(displayDrill) ? 'Sample simulation' : 'Incident simulation'} · {displayDrill.drillId} · {displayDrill.serviceName} · Source {displayDrill.sourceIncidentId}
              {hardMode && ' · Hard mode'}
            </div>
            <h2 className="wr-title" ref={headingRef} tabIndex={-1}>
              {displayDrill.title}
            </h2>
          </div>

          <div className="wr-telemetry">
            {hardMode && !playState?.resolved && (
              <span className="wr-hard-pill" role="status" aria-live="off">
                Decision timer · {decisionSeconds}s
              </span>
            )}
            {selectedDrill.status === 'published' && !playState?.resolved && (
              <button
                type="button"
                className="fd-btn"
                disabled={busy}
                onClick={() => (logEntries.length ? setConfirmExit(true) : onSelectDrill(null))}
              >
                {embedded ? 'Back to incident' : 'Change drill'}
              </button>
            )}

            <div className="wr-mttr-strip">
              <div className="wr-mttr-meta">
                <div className="wr-mttr-label">
                  <span>Elapsed</span>
                  <span>Target {selectedDrill.targetMttrMinutes} min</span>
                </div>
                <div className="wr-mttr-track" aria-hidden="true">
                  <div
                    className={`wr-mttr-fill${mttrTone}`}
                    style={{ transform: `scaleX(${fillScale})` }}
                  />
                  {logEntries.map((entry, idx) => {
                    const pct = Math.min(98, (entry.clockAfter / targetMin) * 100);
                    return (
                      <span
                        key={`${entry.choiceId}-tick-${idx}`}
                        className="wr-mttr-tick"
                        style={{ left: `${pct}%` }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="wr-clock-box">
                <div className={`wr-clock${playState?.resolved ? ' resolved' : ''}`}>
                  {formatClock(elapsedMin)}
                </div>
              </div>
            </div>

            {!!playState?.trapsHit.length && (
              <span className="wr-trap-pill has-traps" aria-live="polite">
                <Icon name="warning" size={13} />
                {playState.trapsHit.length} disruptive {playState.trapsHit.length === 1 ? 'action' : 'actions'}
              </span>
            )}
          </div>
        </div>

        {confirmExit && (
          <div className="wr-preview-banner" role="alert">
            <strong>Leave this drill? Your current attempt will be lost.</strong>
            <div className="fd-actions">
              <button className="fd-btn" type="button" onClick={() => setConfirmExit(false)}>Continue drill</button>
              <button className="fd-btn" type="button" onClick={() => onSelectDrill(null)}>Leave drill</button>
            </div>
          </div>
        )}

        {playState?.resolved && (
          <>
            <h3 ref={promptRef} tabIndex={-1} className="wr-resolved">
              <Icon name="checkCircle" size={17} />
              Simulation complete
            </h3>
            {debrief ? (
              <DebriefPanel
                embedded={embedded}
                drill={displayDrill}
                debrief={debrief}
                initialHypothesis={committedHypothesis}
                onReplay={() => {
                  setHardMode(false);
                  void beginDrill(selectedDrill);
                }}
                onReplayHardMode={() => {
                  setHardMode(true);
                  setMutationSeed((s) => s + 31);
                  void beginDrill(selectedDrill);
                }}
                onPickAnother={() => onSelectDrill(null)}
              />
            ) : debriefError ? (
              <div className="fd-section-msg error" role="alert">
                <span>Could not load results. {debriefError}</span>
                <button type="button" className="fd-btn" disabled={busy} onClick={() => void retryDebrief()}>
                  Retry results
                </button>
                <button type="button" className="fd-btn" disabled={busy} onClick={() => onSelectDrill(null)}>
                  {embedded ? 'Back to incident' : 'Leave drill'}
                </button>
              </div>
            ) : (
              <p className="wr-pending" role="status">
                {provisional
                  ? <>Score <strong>{provisional.score}</strong> · {provisional.band}. Saving your result and loading the debrief…</>
                  : 'Loading drill results…'}
              </p>
            )}
          </>
        )}

        <div className="wr-grid">
          <div className="wr-rail">
            {!playState?.resolved && (
              <div className="wr-alert">
                <div className="wr-alert-meta">
                  <Icon name="warning" size={14} /> Simulated alert · {displayDrill.alert.severity} · {displayDrill.alert.time}
                </div>
                <p className="wr-alert-text">{displayDrill.alert.text}</p>
              </div>
            )}

            {!playState && error ? null : !playState ? (
              <div style={{ marginBottom: 16 }}>
                <div className="fd-skeleton" style={{ height: 22, width: '60%', marginBottom: 10 }} />
                <div className="fd-skeleton" style={{ height: 48, marginBottom: 9 }} />
                <div className="fd-skeleton" style={{ height: 48, marginBottom: 9 }} />
                <div className="fd-skeleton" style={{ height: 48 }} />
              </div>
            ) : currentNode && !playState.resolved ? (
              <m.div
                key={`${currentNode.nodeId}-${decision}`}
                initial={{ y: 6 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.22, ease: [0.24, 1, 0.4, 1] }}
              >
                {logEntries.length > 0 && (
                  <div className="wr-latest">
                    <strong>Latest result</strong>
                    <p>{stripClueTimestamp(logEntries[logEntries.length - 1].message)}</p>
                  </div>
                )}
                <div className="wr-progress">
                  <span>Decision {decision}</span>
                </div>
                <h3 className="wr-step-label" ref={promptRef} tabIndex={-1}>{currentNode.prompt}</h3>
                {showHypothesisGate ? (
                  <div className="wr-hypothesis-box" role="region" aria-label="Initial hypothesis">
                    <label htmlFor="wr-hypothesis-input">
                      Based on the alert, what’s your first hypothesis?
                    </label>
                    <textarea
                      id="wr-hypothesis-input"
                      className="fd-input fd-textarea"
                      rows={2}
                      maxLength={400}
                      placeholder="Write a brief hypothesis before revealing actions…"
                      value={hypothesisDraft}
                      onChange={(e) => setHypothesisDraft(e.target.value)}
                    />
                    <div className="fd-actions">
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        onClick={() => {
                          setCommittedHypothesis(hypothesisDraft.trim() || null);
                          setHypothesisRevealed(true);
                        }}
                      >
                        Reveal actions
                      </button>
                      <button
                        type="button"
                        className="fd-btn"
                        onClick={() => {
                          setCommittedHypothesis(null);
                          setHypothesisRevealed(true);
                        }}
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="wr-choices" key={currentNode.nodeId}>
                    {displayedNodeChoices.map((choice, idx) => (
                      <button
                        key={choice.id}
                        type="button"
                        className="wr-choice-btn"
                        disabled={busy || confirmExit}
                        onClick={() => void handleChoice(choice)}
                      >
                        <span className="wr-choice-label">
                          <kbd className="wr-keycap" aria-hidden="true">{idx + 1}</kbd>
                          <span>{choice.label}</span>
                        </span>
                        <Icon name="arrow" size={16} />
                      </button>
                    ))}
                  </div>
                )}
              </m.div>
            ) : null}

            <div className="wr-log-label wr-kicker">
              Action history
              {playState && busy && !playState.resolved && <span role="status">Updating…</span>}
            </div>
            <div
              className="wr-log"
              aria-label="Action history"
              tabIndex={0}
              role="log"
              aria-live="polite"
              ref={logRef}
            >
              {!playState || logEntries.length === 0 ? (
                <div className="wr-log-empty">
                  Actions and their impact will appear here.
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
                        <strong>{entry.label}</strong>
                        {stripClueTimestamp(entry.message)}
                        {metrics.length > 0 && (
                          <span className="wr-metrics">
                            {metrics.map(({ metric, points }) => {
                              const sparkPoints =
                                points.length === 1 && metric.baseline !== undefined
                                  ? [metric.baseline, metric.value]
                                  : points;
                              const toneClass =
                                metric.tone === 'danger'
                                  ? ' wr-metric-danger'
                                  : metric.tone === 'good'
                                    ? ' wr-metric-good'
                                    : '';
                              return (
                                <span className={`wr-metric${toneClass}`} key={metric.key}>
                                  <span className="wr-metric-label">{metric.label}</span>
                                  <span className="wr-metric-value">{metric.display}</span>
                                  {metric.deltaDisplay && (
                                    <span className="wr-metric-delta">({metric.deltaDisplay})</span>
                                  )}
                                  <Sparkline
                                    points={sparkPoints}
                                    label={metric.label}
                                    display={metric.display}
                                  />
                                  {sparkPoints.length > 1 && (
                                    <span className="wr-metric-trend" aria-hidden="true">
                                      {sparkPoints[sparkPoints.length - 1] < sparkPoints[0]
                                        ? '↓'
                                        : sparkPoints[sparkPoints.length - 1] > sparkPoints[0]
                                          ? '↑'
                                          : '→'}
                                    </span>
                                  )}
                                </span>
                              );
                            })}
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
            primaryService={displayDrill.serviceName}
            services={displayDrill.services}
            serviceStatus={effectiveServiceStatus}
            lastBlastMessage={
              playState?.resolved
                ? 'All services recovered.'
                : lastTrapEntry
                  ? `Disruptive action: ${lastTrapEntry.label}`
                  : null
            }
            recovered={Boolean(playState?.resolved)}
          />
        </div>
      </div>
    </div>
  );
}
