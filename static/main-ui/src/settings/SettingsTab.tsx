import { useEffect, useState } from 'react';
import { saveSettings } from '../lib/api';
import type { FireDrillSettings } from '../lib/types';

interface SettingsTabProps {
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
  const [copied, setCopied] = useState(false);
  const [accessBusy, setAccessBusy] = useState(false);
  const [accessMsg, setAccessMsg] = useState<string | null>(null);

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

  // Older servers do not send canManage; treat that as "allowed", as before.
  const canManage = settings.canManage !== false;

  async function handleAdminOnly(next: boolean) {
    setAccessBusy(true);
    setAccessMsg(null);
    try {
      await saveSettings({ adminOnly: next });
      await onSaved();
    } catch (err) {
      setAccessMsg(err instanceof Error ? err.message : 'Could not change who can manage FireDrill.');
    } finally {
      setAccessBusy(false);
    }
  }

  async function copyMcpUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!canManage && (
        <div className="fd-section-msg" role="status">
          <span>
            &quot;Admins only&quot; is on, so only Jira admins can change these settings, publish drills
            or load and clear demo data. You can still draft and play drills.
          </span>
        </div>
      )}

      <form className="fd-card" onSubmit={(e) => void handleSave(e)}>
        <h2 style={{ margin: '0 0 12px', fontSize: 17 }}>
          Incident detection &amp; Live Mode
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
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
              <select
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
                type="text"
                className="fd-input"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              />
            )}
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              Incident label (fallback on sites without Incident issue type)
            </span>
            <input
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
              Live-mode automatic comment threshold: <strong>{threshold}%</strong>
            </span>
            <input
              type="range"
              min={40}
              max={90}
              step={5}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              style={{ maxWidth: 340 }}
            />
          </label>
        </div>

        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="submit" className="fd-btn fd-btn-primary" disabled={saving || !canManage}>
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
        <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Demo data</h3>
        <p style={{ margin: '0 0 12px', color: 'var(--fd-text-subtle)', fontSize: 13 }}>
          Status:{' '}
          <strong>{settings.demoMode ? 'Demo drills loaded' : 'Real site mode (demo cleared)'}</strong>.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="fd-btn fd-btn-primary"
            disabled={demoBusy || !canManage}
            onClick={() => void onLoadDemo()}
          >
            {demoBusy ? 'Working…' : 'Load Demo Drills'}
          </button>
          <button
            type="button"
            className="fd-btn fd-btn-danger"
            disabled={demoBusy || !canManage}
            onClick={() => void onClearDemo()}
          >
            {demoBusy ? 'Working…' : 'Clear demo data'}
          </button>
        </div>
      </div>

      <div className="fd-card">
        <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Who can manage FireDrill</h3>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13 }}>
          <input
            type="checkbox"
            checked={Boolean(settings.adminOnly)}
            disabled={accessBusy}
            onChange={(e) => void handleAdminOnly(e.target.checked)}
          />
          <span>
            <strong>Admins only.</strong> Only Jira admins can publish drills, change these settings and load
            or clear demo data. Everyone can still draft and play drills. Turning this on or off also takes a
            Jira admin.
          </span>
        </label>
        {accessMsg && (
          <p className="fd-status-err" role="alert" style={{ margin: '10px 0 0' }}>
            {accessMsg}
          </p>
        )}
      </div>

      <div className="fd-card">
        <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>
          MCP server for coding agents (Claude Code, Cursor)
        </h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
          <div className="fd-code-box" style={{ flex: '1 1 280px' }}>
            {mcpUrl}
          </div>
          <button type="button" className="fd-btn" onClick={() => void copyMcpUrl()}>
            {copied ? 'Copied!' : 'Copy URL'}
          </button>
        </div>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: 'var(--fd-text-subtle)' }}>
          <li>Open Atlassian Administration → Apps → Sites → Connected apps.</li>
          <li>Enable external MCP access for FireDrill (off by default).</li>
          <li>Add the server URL above to Claude Code or Cursor; tools run with the caller&apos;s permissions.</li>
        </ol>
      </div>

      <div className="fd-card">
        <h3 style={{ margin: '0 0 6px', fontSize: 15 }}>Privacy &amp; guardrails</h3>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--fd-text-subtle)' }}>
          All drills, attempts, and incident memories stay inside Atlassian Forge SQL. FireDrill uses no external servers and no AI calls of any kind. Drafts are built from the incident's own text; a human always reviews and publishes. Readiness is tracked per service with no individual rankings.
        </p>
      </div>
    </div>
  );
}
