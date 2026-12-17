import { useEffect, useState } from 'react';
import { Icon } from '../Icon';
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
  const [isResolved, setIsResolved] = useState(false);
  const [readinessError, setReadinessError] = useState(false);
  const [readinessRequest, setReadinessRequest] = useState(0);
  const [canManage, setCanManage] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  // How this site marks incidents, so the hint names the right label (Settings can change it).
  const [marker, setMarker] = useState({ label: 'incident', issueType: '' });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [res, settings] = await Promise.all([getIssueMatch({ issueKey }), getSettings().catch(() => null)]);
      setCanManage(settings?.canManage === true);
      setIsResolved(res.isResolved === true);
      setIsIncident(res.isIncident);
      const usable = usableMatches(res.matches);
      setMatches(usable);
      if (!res.isIncident) {
        if (settings) {
          setMarker({
            label: settings.incidentLabel || 'incident',
            issueType: settings.issueTypeExists ? settings.incidentIssueType : '',
          });
        }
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

  // Responder information is secondary. A slow lookup must not delay the verified fix.
  const service = !loading && !error && isIncident ? matches[0]?.service : undefined;
  useEffect(() => {
    let current = true;
    setReadiness(null);
    setReadinessError(false);
    if (service) {
      void getReadiness({ service }).then(rows => {
        if (current) setReadiness(rows[0] ?? null);
      }).catch(() => {
        if (current) setReadinessError(true);
      });
    }
    return () => { current = false; };
  }, [service, readinessRequest]);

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
    <div className="fd-app fd-issue">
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
            <div className="fd-actions">
              <span className="fd-pill fd-pill-info">
                {best.score >= STRONG_MATCH_SCORE ? 'Best match' : 'Possible match'}: {best.incidentId} ({best.score}%)
              </span>
              <span className="fd-id">{best.service}</span>
            </div>
            <h2>{best.title}</h2>
            <div className="fd-guidance fd-avoid">
              <strong><Icon name="warning" />Do not repeat</strong>
              <p>{best.trap || 'No trap recorded.'}</p>
            </div>
            <div className="fd-guidance fd-fix">
              <strong><Icon name="check" />Verified fix</strong>
              <p>{best.verifiedFix || 'No fix recorded.'}</p>
              {best.runbookRef && <p>Runbook: {best.runbookRef}</p>}
            </div>
            {best.drillId && <p className="fd-help">Practise {best.drillId} in the FireDrill War Room.</p>}
          </>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            No matching past incident yet for <strong>{issueKey}</strong>.
          </div>
        )}

        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canManage && !isResolved && <p className="fd-help">Move {issueKey} to Done in Jira before drafting, or choose a resolved incident in the Drill Library.</p>}
          {canManage && isResolved && <button
            type="button"
            className="fd-btn fd-btn-primary"
            disabled={draftBusy}
            onClick={() => void handleTurnIntoDrill()}
          >
            {draftBusy ? 'Drafting…' : `Turn ${issueKey} into drill`}
          </button>}
          <button type="button" className="fd-btn" disabled={draftBusy} onClick={() => void load()}>
            <Icon name="refresh" /> Refresh
          </button>
        </div>
      </div>

      {readinessError && (
        <div className="fd-section-msg error" role="alert">
          <span>Could not load responders.</span>
          <button type="button" className="fd-btn" onClick={() => setReadinessRequest(n => n + 1)}>Retry responders</button>
        </div>
      )}
      {service && !readiness && !readinessError && <p role="status">Loading responders…</p>}
      {readiness && (
        <div className="fd-card">
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
            Who knows {readiness.service} ({readiness.drilledCount} of {readiness.responderCount} drilled)
          </div>
          {readiness.responders.length === 0 && <p>No responders recorded for this service.</p>}
          <div className="fd-actions">
            {readiness.responders.map((r) => (
              <span
                key={r.accountId}
                className={`fd-pill ${r.drilled ? 'fd-pill-success' : 'fd-pill-info'}`}
              >
                <span aria-hidden="true">{r.drilled ? '✓' : '–'}</span>
                {r.displayName}
                <span className="fd-sr-only">{r.drilled ? 'Drilled' : 'Not yet drilled'}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
