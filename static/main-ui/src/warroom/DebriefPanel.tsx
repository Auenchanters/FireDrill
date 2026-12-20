import type { CSSProperties } from 'react';
import { DrillSources } from '../SourceLinks';
import { Icon } from '../Icon';
import { BAND_LABELS, READY_SCORE } from '@shared/score';
import type { Band, Debrief, DrillScenario } from '@shared/types';

interface DebriefPanelProps {
  embedded?: boolean;
  drill: DrillScenario;
  debrief: Debrief;
  onReplay: () => void;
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
  onReplay,
  onPickAnother,
}: DebriefPanelProps) {
  const { attempt, deductions, skippedKnowledge, whoToAsk, verifiedFixSummary } =
    debrief;
  const repeated = attempt.path.length - new Set(attempt.path).size;
  const over = attempt.simulatedMttrMinutes - drill.targetMttrMinutes;
  const clampedScore = Math.max(0, Math.min(100, attempt.score));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clampedScore / 100);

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
          <button type="button" className="fd-btn" onClick={onPickAnother}>
            {embedded ? 'Back to incident' : drill.status === 'draft' ? 'Return to library' : 'Choose another drill'}
          </button>
        </div>
      </div>

      <div className="db-review">
        <div>
          <h4>
            <Icon name="check" size={16} />
            Recorded resolution
          </h4>
          <p>{verifiedFixSummary}</p>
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
            Start at 100. Each disruptive action costs 25 points. Each full 5 minutes over target costs 10. Consulting guidance early can add 5, up to 100.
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
    </section>
  );
}
