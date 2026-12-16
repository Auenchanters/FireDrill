import { Icon } from '../Icon';
import { BAND_LABELS } from '@shared/score';
import type { Band, Debrief, DrillScenario } from '@shared/types';

interface DebriefPanelProps {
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

export function DebriefPanel({
  drill,
  debrief,
  onReplay,
  onPickAnother,
}: DebriefPanelProps) {
  const { attempt, deductions, skippedKnowledge, whoToAsk, verifiedFixSummary } =
    debrief;

  return (
    <section className="db-panel" aria-label="Drill debrief">
      <div className="db-header">
        <div>
          <div className="wr-kicker">Debrief · Score out of 100</div>
          <div className="db-score-row" role="status">
            <span className={BAND_CLASS[attempt.band]}>
              <b>{attempt.score}</b> · {BAND_LABELS[attempt.band]}
            </span>
          </div>
        </div>
        <div className="db-time">
          <div className="wr-kicker">Recovery time</div>
          <strong>{attempt.simulatedMttrMinutes} min</strong> · target {drill.targetMttrMinutes} min
        </div>
        <div className="fd-actions">
          <button type="button" className="fd-btn fd-btn-primary" onClick={onReplay}>
            <Icon name="replay" />Replay drill
          </button>
          <button type="button" className="fd-btn" onClick={onPickAnother}>
            {drill.status === 'draft' ? 'Return to Library' : 'Choose another drill'}
          </button>
        </div>
      </div>
      <div className="db-review">
        <div>
          <h4><Icon name="check" />Verified fix</h4>
          <p>{verifiedFixSummary}</p>
          {drill.runbookRef && <p className="db-ref">Runbook: {drill.runbookRef}</p>}
          {whoToAsk.length > 0 && <p>Ask next time: {whoToAsk.join(', ')}</p>}
        </div>
        <div>
          <h4>Score breakdown</h4>
          {deductions.length === 0 && <p>No penalties for traps or time.</p>}
          {deductions.map((d, idx) => (
            <div className="db-deduction-row" key={idx}>
              <span>{d.reason}</span><strong>{d.points > 0 ? '+' : ''}{d.points}</strong>
            </div>
          ))}
          {attempt.score === 0 && <p>Scores stop at zero.</p>}
          {skippedKnowledge && <p>You skipped: {skippedKnowledge}</p>}
        </div>
      </div>
    </section>
  );
}
