import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ClearDemoButton } from '../ClearDemoButton';
import { Icon } from '../Icon';
import { saveSettings } from '../lib/api';
import type { FireDrillSettings } from '../lib/types';

const DiagnosticsPanel = lazy(() =>
  import('./DiagnosticsPanel').then((mod) => ({ default: mod.DiagnosticsPanel })),
);
const MatcherLab = lazy(() =>
  import('./MatcherLab').then((mod) => ({ default: mod.MatcherLab })),
);

interface SettingsTabProps {
  onChooseIncident: () => void;
  onBuildCustomDrill?: (service?: string) => void;
  settings: FireDrillSettings | null;
  loading: boolean;
  error?: string | null;
  demoBusy?: boolean;
  onRetry?: () => Promise<void>;
  onSaved: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
}

export function SettingsTab({
  onChooseIncident,
  onBuildCustomDrill,
  settings,
  loading,
  error,
  demoBusy = false,
  onRetry,
  onSaved,
  onLoadDemo,
  onClearDemo,
}: SettingsTabProps) {
  const [issueType, setIssueType] = useState('Incident');
  const [label, setLabel] = useState('incident');
  const [threshold, setThreshold] = useState(60);
  const [comments, setComments] = useState(false);
  const [projectKeysInput, setProjectKeysInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'ok' | 'err'>('ok');
  const address = useRef<HTMLInputElement>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');

  useEffect(() => {
    if (copyState !== 'copied') return;
    const timeout = window.setTimeout(() => setCopyState('idle'), 2200);
    return () => window.clearTimeout(timeout);
  }, [copyState]);

  const savedProjectKeysText = (settings?.commentProjectKeys ?? []).join(', ');
  useEffect(() => {
    if (!settings) return;
    setIssueType(settings.incidentIssueType);
    setLabel(settings.incidentLabel);
    setThreshold(settings.matchThreshold);
    setComments(settings.automaticComments);
    setProjectKeysInput(savedProjectKeysText);
  }, [settings?.incidentIssueType, settings?.incidentLabel, settings?.matchThreshold, settings?.automaticComments, savedProjectKeysText]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="fd-skeleton" style={{ height: 190 }} />
        <div className="fd-skeleton" style={{ height: 120 }} />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="fd-section-msg error" role="alert">
        <span>{error ?? 'Could not load FireDrill settings.'}</span>
        {onRetry && (
          <button type="button" className="fd-btn" onClick={() => void onRetry()}>
            Retry
          </button>
        )}
      </div>
    );
  }

  const parsedProjectKeys = Array.from(
    new Set(
      projectKeysInput
        .split(/[,\s]+/)
        .map((k) => k.trim().toUpperCase())
        .filter(Boolean),
    ),
  );
  const savedProjectKeys = settings.commentProjectKeys ?? [];
  const projectsChanged =
    parsedProjectKeys.length !== savedProjectKeys.length ||
    parsedProjectKeys.some((k, idx) => k !== savedProjectKeys[idx]);
  const dirty =
    comments !== settings.automaticComments ||
    projectsChanged ||
    issueType !== settings.incidentIssueType ||
    label !== settings.incidentLabel ||
    threshold !== settings.matchThreshold;
  const missingType = settings.availableIssueTypes?.length
    ? !settings.availableIssueTypes.some((t) => t.toLowerCase() === issueType.trim().toLowerCase())
    : !settings.issueTypeExists;
  const rawAppId = settings.appId ?? '<appId>';
  const shortAppId = rawAppId.includes('/') ? rawAppId.split('/').pop()! : rawAppId;
  const mcpUrl = `https://mcp.atlassian.com/forge/${shortAppId}`;
  const thresholdPct = Math.max(0, Math.min(100, (threshold - 40) * 2));
  const exampleQualifies = comments && threshold <= 68;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const incidentIssueType = issueType.trim() || 'Incident';
      const incidentLabel = label.trim() || 'incident';
      await saveSettings({
        incidentIssueType,
        incidentLabel,
        matchThreshold: threshold,
        automaticComments: comments,
        commentProjectKeys: parsedProjectKeys,
      });
      setIssueType(incidentIssueType);
      setLabel(incidentLabel);
      setProjectKeysInput(parsedProjectKeys.join(', '));
      await onSaved();
      setStatusKind('ok');
      setStatusMsg('Settings saved.');
    } catch (err) {
      setStatusKind('err');
      setStatusMsg(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function copyMcpUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopyState('copied');
    } catch {
      setCopyState('manual');
      address.current?.focus();
      address.current?.select();
    }
  }

  return (
    <div className="fd-settings">
      <div className="fd-page-head">
        <div>
          <h2>Site settings</h2>
          <p>These settings apply to all Jira projects on this site.</p>
        </div>
      </div>
      {!settings.canManage && (
        <p className="fd-help">
          Only Jira administrators can change settings, manage sample data or create and publish drills.
        </p>
      )}
      <div className="fd-settings-main">
      <form className="fd-card" onSubmit={(e) => void handleSave(e)} onChange={() => setStatusMsg(null)}>
        <h3>Incident criteria and Jira comments</h3>
        <div className="fd-fields">
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>
              Incident issue type
              {missingType && (
                <span className="fd-pill fd-pill-warn" style={{ marginLeft: 8 }}>
                  not on this site
                </span>
              )}
            </span>
            {settings.availableIssueTypes && settings.availableIssueTypes.length > 0 ? (
              <select
                disabled={!settings.canManage || saving || demoBusy}
                className="fd-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {!settings.availableIssueTypes.includes(issueType) && (
                  <option value={issueType}>{issueType} (not on this site)</option>
                )}
                {settings.availableIssueTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            ) : (
              <input
                disabled={!settings.canManage || saving || demoBusy}
                type="text"
                className="fd-input"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              />
            )}
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 500, fontSize: 13 }}>Incident label</span>
            <input
              disabled={!settings.canManage || saving || demoBusy}
              type="text"
              className="fd-input"
              maxLength={255}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
        </div>

        <p className="fd-help">
          An issue qualifies if it has either the selected type or the label. Leaving the label blank restores “incident”.
        </p>

        <label className="fd-toggle-comments">
          <input
            type="checkbox"
            checked={comments}
            disabled={!settings.canManage || saving || demoBusy}
            onChange={(e) => setComments(e.target.checked)}
          />
          <span>Post automatic Jira comments</span>
        </label>
        <p className="fd-help">
          Saved site setting · {settings.automaticComments ? 'On' : 'Off'}. The issue panel works independently.
        </p>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          <span style={{ fontWeight: 500, fontSize: 13 }}>Limit comments to project keys (optional)</span>
          <input
            type="text"
            className="fd-input"
            placeholder="All projects (or comma-separated keys, e.g. OPS, SRE)"
            disabled={!comments || !settings.canManage || saving || demoBusy}
            value={projectKeysInput}
            onChange={(e) => {
              setProjectKeysInput(e.target.value);
              setStatusMsg(null);
            }}
          />
        </label>
        <section className="fd-sensitivity" aria-label="Comment matching">
          <div className="fd-match-heading">
            <label htmlFor="fd-match-score">Minimum match score</label>
            <strong>
              {threshold}
              <small> / 100</small>
            </strong>
          </div>
          <p id="fd-score-meaning">
            FireDrill compares symptoms with resolved incidents in the same Jira project. Higher scores mean closer matches. Drill results are separate.
          </p>
          <div className="fd-range">
            <input
              id="fd-match-score"
              type="range"
              min={40}
              max={90}
              step={1}
              disabled={!comments || !settings.canManage || saving || demoBusy}
              aria-describedby="fd-score-meaning fd-score-impact"
              aria-valuetext={`${threshold} out of 100. ${
                comments ? 'Matches at this score or higher can trigger a comment.' : 'Automatic comments are off.'
              }`}
              value={threshold}
              onChange={(e) => {
                setThreshold(Number(e.target.value));
                setStatusMsg(null);
              }}
              style={{ '--match-fill': `${thresholdPct}%` } as React.CSSProperties}
            />
            <div className="fd-range-scale">
              <span>40 · More matches</span>
              <span>90 · Fewer matches</span>
            </div>
          </div>

          <div className="fd-presets" role="group" aria-label="Match score presets">
            {(
              [
                [40, 'Broad'],
                [60, 'Balanced'],
                [90, 'Strict'],
              ] as const
            ).map(([value, name]) => (
              <button
                type="button"
                key={value}
                className="fd-btn"
                aria-pressed={threshold === value}
                disabled={!comments || !settings.canManage || saving || demoBusy}
                onClick={() => {
                  setThreshold(value);
                  setStatusMsg(null);
                }}
              >
                {name} · {value}
              </button>
            ))}
          </div>

          <div className={`fd-gauge${!comments ? ' is-disabled' : ''}`} aria-hidden="true">
            <div className="fd-gauge-bar">
              <div className="fd-gauge-qualify" style={{ left: `${thresholdPct}%` }} />
              <span className="fd-gauge-pin-label">Example 68</span>
              <span className={`fd-gauge-pin${exampleQualifies ? '' : ' suppressed'}`} />
            </div>
          </div>

          <div className="fd-impact" role="status" id="fd-score-impact">
            <strong>{comments ? `Scores of ${threshold} or higher qualify` : 'Comments are off'}</strong>
            <p>
              {!comments
                ? 'Turn on automatic comments to adjust the score. No comments will be sent while this setting is off.'
                : `Example with a match score of 68 — ${
                    threshold <= 68 ? 'FireDrill can post one comment' : 'no comment is posted'
                  }. ${
                    parsedProjectKeys.length > 0
                      ? `Applies to: ${parsedProjectKeys.join(', ')}.`
                      : 'Applies to: all projects on this site.'
                  }`}
            </p>
          </div>
        </section>

        <details className="fd-example">
          <summary>Preview the comment</summary>
          <p>
            FireDrill found a possible repeat incident. Open the FireDrill issue panel to review the earlier incident and its recorded resolution.
          </p>
        </details>

        <div className="fd-actions">
          <button
            type="submit"
            className="fd-btn fd-btn-primary"
            disabled={!settings.canManage || saving || demoBusy}
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>
          {dirty && !statusMsg && <span role="status" className="fd-id">Unsaved changes</span>}
          {statusMsg && (
            <span
              className={statusKind === 'err' ? 'fd-status-err' : 'fd-status-ok'}
              role={statusKind === 'err' ? 'alert' : 'status'}
            >
              {statusMsg}
            </span>
          )}
        </div>
      </form>

      <Suspense fallback={<div className="fd-skeleton" style={{ height: 180 }} />}>
        <MatcherLab threshold={threshold} demoMode={settings.demoMode} />
        {settings.canManage && (
          <DiagnosticsPanel onBuildDrillForService={(svc) => onBuildCustomDrill?.(svc)} />
        )}
      </Suspense>
      </div>

      <aside className="fd-settings-aside" aria-label="Site setup and integrations">
        {settings.canManage && (
          <section className="fd-card">
            <h3>Start with a resolved incident</h3>
            <p className="fd-help">
              Add <strong>Wrong move:</strong> and <strong>Verified fix:</strong> on separate lines in Jira. Move the issue to Done, then choose it to review a draft.
            </p>
            {dirty && (
              <p className="fd-help">
                Save changes to use the new incident criteria. The picker uses the saved settings.
              </p>
            )}
            <button type="button" className="fd-btn" onClick={onChooseIncident}>
              Choose a Jira incident
            </button>
          </section>
        )}

        <div className="fd-card">
          <h3>Sample data</h3>
          <p role="status" className="fd-help">
            {settings.demoMode
              ? 'Sample drills loaded. Sample rows are marked in Readiness.'
              : 'The original samples are not loaded. Drills created from samples keep their sample label.'}{' '}
            Loading adds three drills and fictional responders for everyone on this site.
          </p>
          <div className="fd-actions">
            <button
              type="button"
              className="fd-btn"
              disabled={!settings.canManage || saving || demoBusy}
              onClick={() => void onLoadDemo()}
            >
              {demoBusy ? 'Working…' : settings.demoMode ? 'Reload sample drills' : 'Load sample drills'}
            </button>
            {settings.canManage && settings.demoMode && (
              <ClearDemoButton busy={saving || demoBusy} onClear={onClearDemo} />
            )}
          </div>
        </div>

        <div className="fd-card">
          <h3>Coding agent connection (MCP)</h3>
          <div className="fd-address">
            <input ref={address} className="fd-input" value={mcpUrl} readOnly aria-label="MCP server URL" />
            <button type="button" className="fd-btn" onClick={() => void copyMcpUrl()}>
              <Icon name={copyState === 'copied' ? 'check' : 'copy'} size={14} />
              {copyState === 'copied' ? 'Copied!' : 'Copy URL'}
            </button>
          </div>
          {copyState === 'manual' && (
            <p role="status" className="fd-help">Clipboard unavailable. Copy the selected URL manually.</p>
          )}
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            <li>Open Atlassian Administration → Apps → Sites → Connected apps.</li>
            <li>Enable external MCP access for FireDrill (off by default).</li>
            <li>Add the server URL to Claude Code or Cursor. Tools use the caller&apos;s permissions.</li>
          </ol>
        </div>

        <div className="fd-card">
          <h3>Data and access</h3>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--fd-text-subtle)' }}>
            FireDrill stores drills and results in Atlassian Forge SQL and makes no AI calls. Connected clients can read results within the caller’s permissions. Only Jira administrators can publish drills.
          </p>
        </div>
      </aside>
    </div>
  );
}
