import { useEffect, useState } from 'react';
import { STRONG_MATCH_SCORE, usableMatches } from '@shared/format';
import type { MatchResult, ServiceReadiness } from '@shared/types';
import { draftDrillFromIncident, getIssueMatch, getReadiness, getSettings } from '../lib/api';

interface IssuePanelProps {
  issueKey: string;
}

export function IssuePanel({ issueKey }: IssuePanelProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isIncident, setIsIncident] = useState(false);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [readiness, setReadiness] = useState<ServiceReadiness | null>(null);
  const [draftMsg, setDraftMsg] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  // How this site marks incidents, so the hint names the right label (Settings can change it).
  const [marker, setMarker] = useState({ label: 'incident', issueType: '' });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await getIssueMatch({ issueKey });
      setIsIncident(res.isIncident);
      const usable = usableMatches(res.matches);
      setMatches(usable);
      if (!res.isIncident) {
        const settings = await getSettings().catch(() => null);
        if (settings) {
          setMarker({
            label: settings.incidentLabel || 'incident',
            issueType: settings.issueTypeExists ? settings.incidentIssueType : '',
          });
        }
      }
      if (res.isIncident && usable[0]?.service) {
        const svcRows = await getReadiness({ service: usable[0].service });
        setReadiness(svcRows[0] ?? null);
      } else {
        setReadiness(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not inspect this issue.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [issueKey]);

  async function handleTurnIntoDrill() {
    setDraftBusy(true);
    setDraftMsg(null);
    try {
      const res = await draftDrillFromIncident({ issueKey });
      setDraftMsg(
        res.ok
          ? {
              tone: 'info',
              text: `Draft ${res.drillId} saved for ${res.serviceName}. Review and publish it in the FireDrill War Room, Drill Library tab.`,
            }
          : { tone: 'error', text: `No draft saved:\n${res.errors.map((e) => `• ${e}`).join('\n')}` },
      );
    } catch (err) {
      setDraftMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Could not draft a drill.' });
    } finally {
      setDraftBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="fd-app" style={{ padding: 12 }}>
        <div className="fd-skeleton" style={{ height: 84 }} />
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

  const best = matches[0];

  return (
    <div className="fd-app" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {draftMsg && (
        <div className={`fd-section-msg ${draftMsg.tone}`} role={draftMsg.tone === 'error' ? 'alert' : 'status'}>
          <span style={{ whiteSpace: 'pre-wrap' }}>{draftMsg.text}</span>
          <button type="button" className="fd-btn" onClick={() => setDraftMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="fd-card">
        {best ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <strong>
                  {best.score >= STRONG_MATCH_SCORE ? 'Best match' : 'Possible match'}: {best.incidentId} ({best.score}%)
                </strong>{' '}
                — {best.title}
              </div>
              <span className="fd-pill fd-pill-info">{best.service}</span>
            </div>
            <div style={{ marginTop: 10, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ color: 'var(--fd-danger-text)' }}>
                <strong>DO NOT:</strong> {best.trap || 'No trap recorded.'}
              </div>
              <div style={{ color: 'var(--fd-success-text)' }}>
                <strong>VERIFIED FIX:</strong> {best.verifiedFix || 'No fix recorded.'}
                {best.runbookRef ? ` (runbook ${best.runbookRef})` : ''}
              </div>
              {best.drillId && (
                <div>
                  <strong>Practise it:</strong> {best.drillId} in the FireDrill War Room.
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            No matching past incident yet for <strong>{issueKey}</strong>.
          </div>
        )}

        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="fd-btn fd-btn-primary"
            disabled={draftBusy}
            onClick={() => void handleTurnIntoDrill()}
          >
            {draftBusy ? 'Drafting…' : 'Turn into drill'}
          </button>
          <button type="button" className="fd-btn" onClick={() => void load()}>
            Refresh
          </button>
        </div>
      </div>

      {readiness && (
        <div className="fd-card">
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
            Who knows {readiness.service} ({readiness.drilledCount} of {readiness.responderCount} drilled)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {readiness.responders.map((r) => (
              <span
                key={r.accountId}
                className={`fd-pill ${r.drilled ? 'fd-pill-success' : 'fd-pill-info'}`}
              >
                {r.drilled ? '✓' : '–'} {r.displayName}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
