import { type CSSProperties, useMemo, useState } from 'react';
import { diffAttemptWithOptimal, formatDebriefMarkdown } from '@shared/optimalPath';
import { DrillSources } from '../SourceLinks';
import { Icon } from '../Icon';
import { BAND_LABELS, READY_SCORE } from '@shared/score';
import type { Band, Debrief, DrillScenario } from '@shared/types';
import { submitFeedback } from '../lib/api';

interface DebriefPanelProps {
  embedded?: boolean;
  drill: DrillScenario;
  debrief: Debrief;
  initialHypothesis?: string | null;
  onReplay: () => void;
  onReplayHardMode?: () => void;
  onPickAnother: () => void;
}

const BAND_CLASS: Record<Band, string> = {
  ready: 'fd-pill-success',
  practice: 'fd-pill-warn',
  gap: 'fd-pill-danger',
};

const RING_RADIUS = 22;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function DebriefPanel({
  embedded,
  drill,
  debrief,
  initialHypothesis,
  onReplay,
  onReplayHardMode,
  onPickAnother,
}: DebriefPanelProps) {
  const { attempt, deductions, skippedKnowledge, whoToAsk, verifiedFixSummary } =
    debrief;
  const repeated = attempt.path.length - new Set(attempt.path).size;
  const over = attempt.simulatedMttrMinutes - drill.targetMttrMinutes;
  const clampedScore = Math.max(0, Math.min(100, attempt.score));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clampedScore / 100);

  const diff = useMemo(() => diffAttemptWithOptimal(drill, attempt), [drill, attempt]);
  const [mdCopied, setMdCopied] = useState(false);
  const [voteState, setVoteState] = useState<'idle' | 'realistic' | 'outdated'>('idle');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [voteBusy, setVoteBusy] = useState(false);
  const [voteMsg, setVoteMsg] = useState<string | null>(null);

  async function handleCopyMarkdown() {
    const md = formatDebriefMarkdown(drill, debrief, diff, initialHypothesis);
    try {
      await navigator.clipboard.writeText(md);
      setMdCopied(true);
      window.setTimeout(() => setMdCopied(false), 2200);
    } catch {
      setMdCopied(false);
    }
  }

  async function sendVote(reason: 'realistic' | 'outdated', conf?: number) {
    setVoteBusy(true);
    setVoteMsg(null);
    try {
      await submitFeedback({
        targetKind: 'drill',
        targetId: drill.drillId,
        vote: reason === 'realistic' ? 1 : -1,
        reason,
        ...(conf ? { confidence: conf } : confidence ? { confidence } : {}),
      });
      setVoteState(reason);
      setVoteMsg(
        reason === 'outdated'
          ? 'Flagged for review. Thank you for keeping drills accurate.'
          : 'Thanks for the feedback.',
      );
    } catch {
      setVoteMsg('Could not save feedback right now.');
    } finally {
      setVoteBusy(false);
    }
  }

  return (
    <section className="db-panel" aria-label="Drill debrief">
      <div className="db-header">
        <div className="db-score-group">
          <svg
            className="db-score-ring"
            viewBox="0 0 56 56"
            aria-hidden="true"
            focusable="false"
          >
            <circle className="db-ring-track" cx="28" cy="28" r={RING_RADIUS} />
            <circle
              className={`db-ring-arc ${attempt.band}`}
              cx="28"
              cy="28"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div>
            <div className="wr-kicker">Drill score · Target {READY_SCORE}/100</div>
            <div className="db-score-row" role="status">
              <span className={BAND_CLASS[attempt.band]}>
                <b>
                  <span className="fd-sr-only">{attempt.score}</span>
                  <span
                    className="db-count-num"
                    aria-hidden="true"
                    style={{ '--db-score-target': attempt.score } as CSSProperties}
                  />
                </b>{' '}
                · {BAND_LABELS[attempt.band]}
              </span>
            </div>
          </div>
        </div>

        <div className="db-time">
          <div className="wr-kicker">Simulated recovery</div>
          <strong>{attempt.simulatedMttrMinutes} min</strong> · target {drill.targetMttrMinutes} min
          <p className={over > 0 ? 'db-over' : undefined}>
            {over > 0 ? `${over} min over target` : 'Time target met'}
          </p>
        </div>

        <div className="fd-actions">
          <button type="button" className="fd-btn fd-btn-primary" onClick={onReplay}>
            <Icon name="replay" size={15} />
            Repeat drill
          </button>
          {onReplayHardMode && (
            <button type="button" className="fd-btn" onClick={onReplayHardMode}>
              Replay hard mode
            </button>
          )}
          <button type="button" className="fd-btn" onClick={() => void handleCopyMarkdown()}>
            <Icon name={mdCopied ? 'check' : 'copy'} size={15} />
            {mdCopied ? 'Copied Markdown' : 'Copy debrief'}
          </button>
          <button type="button" className="fd-btn" onClick={onPickAnother}>
            {embedded ? 'Back to incident' : drill.status === 'draft' ? 'Return to library' : 'Choose another drill'}
          </button>
        </div>
      </div>

      {diff.optimal && (
        <div className="db-path-diff" aria-label="Path comparison">
          <div className="db-path-row">
            <span className="db-path-title">Your path ({attempt.simulatedMttrMinutes} min)</span>
            <div className="db-path-chips">
              {diff.steps.map((step, idx) => (
                <span
                  key={`${step.choiceId}-${idx}`}
                  className={`db-step-chip ${
                    step.outcomeType === 'cascade_trap'
                      ? 'trap'
                      : step.outcomeType === 'root_fix'
                        ? 'fix'
                        : step.repeated
                          ? 'repeat'
                          : 'diag'
                  }`}
                >
                  {idx + 1}. {step.label} <em>+{step.minutes}m</em>
                </span>
              ))}
            </div>
          </div>
          <div className="db-path-row">
            <span className="db-path-title">Fastest clean path ({diff.optimal.clockMinutes} min · {diff.optimal.score}/100)</span>
            <div className="db-path-chips">
              {diff.optimal.labels.map((label, idx) => (
                <span key={`${diff.optimal!.choiceIds[idx]}-${idx}`} className="db-step-chip optimal">
                  {idx + 1}. {label} <em>+{diff.optimal!.stepMinutes[idx]}m</em>
                </span>
              ))}
            </div>
          </div>
          {diff.divergenceStep !== null && (diff.extraMinutes > 0 || diff.pointsLost > 0) && (
            <p className="db-diverge" role="status">
              Diverged at Decision {diff.divergenceStep}: +{diff.extraMinutes} min{diff.pointsLost > 0 ? `, −${diff.pointsLost} pts` : ''}.
            </p>
          )}
        </div>
      )}
      <div className="db-review">
        <div>
          <h4>
            <Icon name="check" size={16} />
            Recorded resolution
          </h4>
          <p>{verifiedFixSummary}</p>
          {initialHypothesis && (
            <div className="db-hypothesis">
              <strong>Your initial hypothesis:</strong> {initialHypothesis}
            </div>
          )}
          {drill.runbookRef && <p className="db-ref">Runbook: {drill.runbookRef}</p>}
          <DrillSources drill={drill} />
          {debrief.contactsUnavailable && <p role="status">Incident contacts are temporarily unavailable.</p>}
          {whoToAsk.length > 0 && <p>Incident contacts: {whoToAsk.join(', ')}</p>}
        </div>
        <div>
          <h4>Score breakdown</h4>
          {deductions.length === 0 && <p>No points deducted.</p>}
          {deductions.map((d, idx) => (
            <div className="db-deduction-row" key={idx}>
              <span>{d.reason}</span>
              <strong>{d.points > 0 ? '+' : ''}{d.points}</strong>
            </div>
          ))}
          <p>
            Start at 100. Each disruptive action costs 25 points. Each repeated ineffective action costs 5. Each full 5 minutes over target costs 10. Consulting guidance early can add 5, up to 100.
          </p>
          {repeated > 0 && (
            <p>
              {repeated} repeated {repeated === 1 ? 'action' : 'actions'} added time. Review the action history for steps that did not help.
            </p>
          )}
          {attempt.score === 0 && <p>Scores stop at zero.</p>}
          {skippedKnowledge && <p>Review before repeating: {skippedKnowledge}</p>}
        </div>
      </div>

      <div className="db-feedback" role="group" aria-label="Drill feedback">
        <span>Was this drill realistic?</span>
        <div className="fd-actions">
          <button
            type="button"
            className={`fd-btn${voteState === 'realistic' ? ' fd-btn-primary' : ''}`}
            disabled={voteBusy}
            aria-pressed={voteState === 'realistic'}
            onClick={() => void sendVote('realistic')}
          >
            Realistic
          </button>
          <button
            type="button"
            className={`fd-btn${voteState === 'outdated' ? ' fd-btn-danger' : ''}`}
            disabled={voteBusy}
            aria-pressed={voteState === 'outdated'}
            onClick={() => void sendVote('outdated')}
          >
            Outdated fix
          </button>
          <span className="db-conf-group" role="group" aria-label="Confidence rating 1 to 5">
            <span>Confidence:</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`fd-btn db-conf-btn${confidence === n ? ' fd-btn-primary' : ''}`}
                disabled={voteBusy}
                aria-pressed={confidence === n}
                onClick={() => {
                  setConfidence(n);
                  if (voteState !== 'idle') void sendVote(voteState, n);
                }}
              >
                {n}
              </button>
            ))}
          </span>
        </div>
        {voteMsg && <span role="status" className="db-vote-msg">{voteMsg}</span>}
      </div>
    </section>
  );
}
