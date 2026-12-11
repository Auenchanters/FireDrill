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
          <div style={{ fontSize: 12, color: 'var(--fd-text-subtlest)', fontWeight: 600 }}>
            {drill.drillId} · Debrief
          </div>
          <div className="db-score-row" style={{ marginTop: 6 }}>
            <span className={`fd-pill ${BAND_CLASS[attempt.band]}`}>
              {attempt.score} · {BAND_LABELS[attempt.band]}
            </span>
            <span style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
              MTTR <strong>{attempt.simulatedMttrMinutes} min</strong> · target{' '}
              {drill.targetMttrMinutes} min
            </span>
          </div>
        </div>
      </div>

      {deductions.length === 0 ? (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 6,
            background: 'var(--fd-success-bg)',
            color: 'var(--fd-success-text)',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Clean recovery — zero traps triggered and within target MTTR.
        </div>
      ) : (
        <div>
          {deductions.map((d, idx) => (
            <div className="db-deduction-row" key={`${d.reason}-${idx}`}>
              <span>{d.reason}</span>
              <span className="db-deduction-pts">{d.points}</span>
            </div>
          ))}
        </div>
      )}

      <div className="db-meta-list">
        {skippedKnowledge && (
          <div>
            <strong>You skipped:</strong> {skippedKnowledge}
          </div>
        )}
        <div>
          <strong>Verified fix:</strong> {verifiedFixSummary}
        </div>
        {whoToAsk.length > 0 && (
          <div>
            <strong>Ask next time:</strong> {whoToAsk.join(', ')}
          </div>
        )}
      </div>

      <div className="db-actions">
        <button type="button" className="fd-btn fd-btn-primary" onClick={onReplay}>
          Replay drill
        </button>
        {drill.runbookRef && (
          <span className="fd-pill fd-pill-info">
            Runbook: {drill.runbookRef}
          </span>
        )}
        <button type="button" className="fd-btn" onClick={onPickAnother}>
          Choose another drill
        </button>
      </div>
    </section>
  );
}
