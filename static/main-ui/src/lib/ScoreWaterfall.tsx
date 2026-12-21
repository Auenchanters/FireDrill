import { highlightTokens, type MatchExplanation } from '@shared/matcher';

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
