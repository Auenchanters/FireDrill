import { useEffect, useRef, useState } from 'react';
import { ClearDemoButton } from '../ClearDemoButton';
import { Icon } from '../Icon';
import { saveSettings } from '../lib/api';
import type { FireDrillSettings } from '../lib/types';

interface SettingsTabProps {
  onChooseIncident: () => void;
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

  useEffect(() => {
    if (!settings) return;
    setIssueType(settings.incidentIssueType);
    setLabel(settings.incidentLabel);
    setThreshold(settings.matchThreshold);
  }, [settings]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="fd-skeleton" style={{ height: 180 }} />
        <div className="fd-skeleton" style={{ height: 110 }} />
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

  const rawAppId = settings.appId ?? '<appId>';
  const shortAppId = rawAppId.includes('/') ? rawAppId.split('/').pop()! : rawAppId;
  const mcpUrl = `https://mcp.atlassian.com/forge/${shortAppId}`;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveSettings({
        incidentIssueType: issueType.trim() || 'Incident',
        incidentLabel: label.trim() || 'incident',
        matchThreshold: threshold,
      });
      await onSaved();
      setStatusKind('ok');
      setStatusMsg('Settings saved.');
    } catch (err) {
      setStatusKind('err');
      setStatusMsg(
        err instanceof Error ? err.message : 'Could not save settings.',
      );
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
          <h2>Settings</h2>
          <p>Choose which Jira issues FireDrill recognises and when to suggest a fix.</p>
        </div>
      </div>
      {!settings.canManage && <p className="fd-help">Only Jira administrators can change settings, manage demo data or create and publish drills.</p>}
      {settings.canManage && !settings.demoMode && (
        <section className="fd-card">
          <h3>Start with a resolved incident</h3>
          <p className="fd-help">Add <strong>Wrong move:</strong> and <strong>Verified fix:</strong> on separate lines in Jira. Move the issue to Done, then choose it to review a draft.</p>
          <button type="button" className="fd-btn" onClick={onChooseIncident}>Choose a Jira incident</button>
        </section>
      )}
      <form className="fd-card" onSubmit={(e) => void handleSave(e)} onChange={() => setStatusMsg(null)}>
        <h3>Incident detection &amp; Live Mode</h3>
        <div className="fd-fields">
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              Incident issue type
              {!settings.issueTypeExists && (
                <span className="fd-pill fd-pill-warn" style={{ marginLeft: 8 }}>
                  not on this site
                </span>
              )}
            </span>
            {settings.availableIssueTypes && settings.availableIssueTypes.length > 0 ? (
              <select disabled={!settings.canManage}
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
              <input disabled={!settings.canManage}
                type="text"
                className="fd-input"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              />
            )}
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              Incident label
            </span>
            <input disabled={!settings.canManage}
              type="text"
              className="fd-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
        </div>

        <div style={{ marginTop: 14 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              Automatic comment threshold · <strong>{threshold}%</strong>
            </span>
            <input disabled={!settings.canManage}
              type="range"
              min={40}
              max={90}
              step={5}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              aria-valuetext={`${threshold}%`}
            />
          </label>
        </div>

        <p className="fd-help">
          For a new incident, Live Mode points readers to the panel when a real incident in the same project matches at {threshold}% or above.
        </p>
        <div className="fd-actions">
          <button type="submit" className="fd-btn fd-btn-primary" disabled={!settings.canManage || saving || demoBusy}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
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

      <div className="fd-card">
        <h3>Demo data</h3>
        <p role="status" className="fd-help">
          {settings.demoMode ? 'Demo drills loaded' : 'Real site mode (demo cleared)'}.
          {' '}Load three example drills and sample responders for this site.
        </p>
        <div className="fd-actions">
          <button type="button" className="fd-btn" disabled={!settings.canManage || saving || demoBusy} onClick={() => void onLoadDemo()}>
            {demoBusy ? 'Working…' : 'Load Demo Drills'}
          </button>
          {settings.canManage && settings.demoMode && <ClearDemoButton busy={saving || demoBusy} onClear={onClearDemo} />}
        </div>
      </div>

      <div className="fd-card">
        <h3>MCP server for coding agents</h3>
        <div className="fd-address">
          <input ref={address} className="fd-input" value={mcpUrl} readOnly aria-label="MCP server URL" />
          <button type="button" className="fd-btn" onClick={() => void copyMcpUrl()}>
            <Icon name={copyState === 'copied' ? 'check' : 'copy'} />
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
        <h3>Privacy &amp; guardrails</h3>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--fd-text-subtle)' }}>
          All drills, attempts, and incident memories stay inside Atlassian Forge SQL. FireDrill uses no external servers and no AI calls of any kind. Drafts are built from the incident's own text; a human always reviews and publishes. Readiness is tracked per service with no individual rankings.
        </p>
      </div>
    </div>
  );
}
