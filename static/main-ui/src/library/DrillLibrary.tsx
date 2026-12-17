import { ClearDemoButton } from '../ClearDemoButton';
import { Icon } from '../Icon';
import { useEffect, useState } from 'react';
import type { DrillScenario } from '@shared/types';
import { validateScenario } from '@shared/validate';
import { draftDrillFromIncident, listIncidentIssues, publishDrill } from '../lib/api';
import type { IncidentIssueOption } from '../lib/types';

interface DrillLibraryProps {
  openPicker: boolean;
  onPickerOpened: () => void;
  drills: DrillScenario[];
  loading: boolean;
  error?: string | null;
  demoMode: boolean;
  canManage: boolean;
  demoBusy?: boolean;
  activeDrillId?: string;
  onPlayDrill: (drill: DrillScenario) => void;
  onRefresh: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
}

function summarizeDraftTicks(drill: DrillScenario): string[] {
  const res = validateScenario(drill);
  const nodeCount = Object.keys(drill.nodes).length;
  let rootFixes = 0;
  let trapsWithBlast = 0;
  for (const node of Object.values(drill.nodes)) {
    for (const c of node.choices) {
      if (c.outcomeType === 'root_fix') rootFixes += 1;
      if (c.outcomeType === 'cascade_trap' && c.affectedServices.length > 0) {
        trapsWithBlast += 1;
      }
    }
  }

  if (!res.ok) {
    return res.errors;
  }
  return [
    `✓ ${nodeCount} steps`,
    `✓ ${rootFixes === 1 ? 'exactly 1 root fix' : `${rootFixes} root fixes`}`,
    '✓ every choice leads somewhere',
    `✓ ${trapsWithBlast} ${trapsWithBlast === 1 ? 'trap' : 'traps'} with blast effects`,
    '✓ clues on every diagnostic',
  ];
}

export function DrillLibrary({
  openPicker,
  onPickerOpened,
  drills,
  loading,
  error: loadError,
  demoMode,
  canManage,
  demoBusy = false,
  activeDrillId,
  onPlayDrill,
  onRefresh,
  onLoadDemo,
  onClearDemo,
}: DrillLibraryProps) {
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [incidentOptions, setIncidentOptions] = useState<IncidentIssueOption[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [draftingKey, setDraftingKey] = useState<string | null>(null);

  const busy = demoBusy || busyId !== null || draftingKey !== null || loadingIssues;
  const draftCount = drills.filter((d) => d.status === 'draft').length;

  async function handlePublish(drillId: string) {
    setBusyId(drillId);
    setError(null);
    setInfoMsg(null);
    try {
      const result = await publishDrill({ drillId });
      if (!result.ok) {
        setError(
          result.errors?.length
            ? `Could not publish ${drillId}: ${result.errors.join(' ')}`
            : `Could not publish ${drillId}. The drill is no longer available.`,
        );
      }
      if (result.ok) setInfoMsg(`${drillId} published. Play it here or in the War Room.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish drill.');
    } finally {
      setBusyId(null);
    }
  }

  async function loadIncidentOptions() {
    setLoadingIssues(true);
    setIncidentOptions([]);
    setError(null);
    try {
      const list = await listIncidentIssues();
      setIncidentOptions(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load incident issues from Jira.',
      );
    } finally {
      setLoadingIssues(false);
    }
  }

  useEffect(() => {
    if (!openPicker || !canManage) return;
    setPickerOpen(true);
    void loadIncidentOptions();
    onPickerOpened();
  }, [openPicker, canManage]);

  function toggleIncidentPicker() {
    setPickerOpen(!pickerOpen);
    setError(null);
    if (!pickerOpen) void loadIncidentOptions();
  }

  async function refreshLibrary() {
    setError(null);
    await onRefresh();
    if (pickerOpen) await loadIncidentOptions();
  }

  async function handleTurnIntoDrill(issueKey: string) {
    setDraftingKey(issueKey);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await draftDrillFromIncident({ issueKey });
      if (res.ok) {
        setPickerOpen(false);
        setInfoMsg(`Draft ${res.drillId} saved from ${issueKey}. Preview it, then publish it below.`);
        await onRefresh();
      } else {
        setError(`No draft saved for ${issueKey}:\n${res.errors.map((e) => `• ${e}`).join('\n')}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not draft a drill.');
    } finally {
      setDraftingKey(null);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="fd-skeleton" style={{ height: 58 }} />
        <div className="fd-skeleton" style={{ height: 58 }} />
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="fd-section-msg error" role="alert">
          <span style={{ whiteSpace: 'pre-wrap' }}>{error}</span>
          <button type="button" className="fd-btn" onClick={() => void refreshLibrary()}>
            Retry
          </button>
        </div>
      )}

      {infoMsg && (
        <div className="fd-section-msg info">
          <span style={{ whiteSpace: 'pre-wrap' }}>{infoMsg}</span>
          <button type="button" className="fd-btn" onClick={() => setInfoMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="fd-page-head">
        <div>
          <h2>Drill Library</h2>
          <p>{drills.length - draftCount} published · {draftCount} {draftCount === 1 ? 'draft' : 'drafts'}</p>
        </div>
        <div className="fd-actions">
          {canManage && <button type="button" className="fd-btn fd-btn-primary" disabled={busy}
            aria-expanded={pickerOpen} onClick={toggleIncidentPicker}>
            {pickerOpen ? 'Close incident picker' : '+ New drill from an incident'}
          </button>}
          <button type="button" className="fd-btn" disabled={busy} onClick={() => void refreshLibrary()}>
            <Icon name="refresh" /> Refresh
          </button>
          {canManage && demoMode && <ClearDemoButton busy={busy} onClear={onClearDemo} />}
        </div>
      </div>

      {pickerOpen && (
        <div className="fd-card fd-picker">
          <h3>Choose a Jira incident</h3>
          <p>Put “Wrong move:” and “Verified fix:” on separate lines in the issue. FireDrill checks the draft before you review and publish it.</p>
          {loadingIssues ? (
            <div className="fd-skeleton" style={{ height: 42 }} />
          ) : error && incidentOptions.length === 0 ? null : incidentOptions.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
              No incident issues found yet. Add the configured incident label (default{' '}
              <code>incident</code>) to any Jira issue or load demo drills.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {incidentOptions.map((item) => {
                const existing = drills.find((drill) =>
                  drill.status === 'draft' && drill.sourceIncidentId === item.key,
                );
                return (
                  <div className="fd-incident-row" key={item.key}>
                    <div>
                      <strong>{item.key}</strong> · {item.summary}
                      {!item.resolved && <p className="fd-help">Move this incident to Done in Jira to create a drill.</p>}
                      {existing && <p className="fd-status-ok">Existing draft: {existing.drillId}</p>}
                    </div>
                    <button
                      type="button"
                      className={existing ? 'fd-btn' : 'fd-btn fd-btn-primary'}
                      disabled={busy || !item.resolved || !canManage}
                      onClick={() => void handleTurnIntoDrill(item.key)}
                    >
                      {draftingKey === item.key ? 'Drafting…' : existing ? 'Create another draft' : 'Turn into drill'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {drills.length === 0 ? (
        loadError ? null : (
          <div className="fd-empty">
            <h3>No drills yet</h3>
            <p>
              {canManage ? 'Use the sample outages or choose an incident from Jira to draft your first drill.'
                : 'Ask a Jira administrator to publish a drill from an issue you can open.'}
            </p>
            {canManage && <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={demoBusy}
              onClick={() => void onLoadDemo()}
            >
              {demoBusy ? 'Loading demo drills…' : 'Load Demo Drills'}
            </button>}
          </div>
        )
      ) : (
        <div className="fd-drills">
          {drills.map((drill) => {
            const isDraft = drill.status === 'draft';
            const resume = activeDrillId === drill.drillId;
            const validation = isDraft ? validateScenario(drill) : { ok: true, errors: [] };
            const ticks = isDraft ? summarizeDraftTicks(drill) : [];

            return (
              <div className={`fd-card fd-drill${isDraft ? ' fd-draft' : ''}`} key={drill.drillId}>
                <div className="fd-drill-row">
                  <div>
                    <div className="fd-actions">
                      <span className="fd-id">{drill.drillId}</span>
                      <span className={`fd-pill ${isDraft ? 'fd-pill-warn' : 'fd-pill-success'}`}>
                        {isDraft ? 'Draft' : 'Published'}
                      </span>
                    </div>
                    <h3>{drill.title}</h3>
                    <p>{drill.serviceName} · Source {drill.sourceIncidentId} · Target MTTR {drill.targetMttrMinutes} min</p>
                  </div>
                  <div className="fd-actions">
                    <button
                      type="button"
                      className={isDraft ? 'fd-btn' : 'fd-btn fd-btn-primary'}
                      disabled={busy}
                      onClick={() => {
                        if (activeDrillId && !resume) setSwitchTo(drill.drillId);
                        else onPlayDrill(drill);
                      }}
                    >
                      <Icon name="play" /> {resume ? 'Resume' : isDraft ? 'Preview' : 'Play'}
                    </button>
                    {isDraft && canManage && (
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        disabled={!validation.ok || busy}
                        onClick={() => void handlePublish(drill.drillId)}
                      >
                        {busyId === drill.drillId ? 'Publishing…' : 'Publish'}
                      </button>
                    )}
                  </div>
                </div>

                {switchTo === drill.drillId && activeDrillId && !resume && (
                  <div className="fd-confirm" role="group" aria-label="Change drill">
                    <p>Starting {drill.drillId} will discard your attempt on {activeDrillId}.</p>
                    <div className="fd-actions">
                      <button type="button" className="fd-btn" onClick={() => setSwitchTo(null)} autoFocus>Cancel</button>
                      <button type="button" className="fd-btn fd-btn-danger" disabled={busy} onClick={() => onPlayDrill(drill)}>
                        Switch drill
                      </button>
                    </div>
                  </div>
                )}

                {isDraft && (
                  <ul className={`fd-checks ${validation.ok ? 'fd-status-ok' : 'fd-status-err'}`}>
                    {ticks.map((tick, index) => <li key={index}>{tick}</li>)}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
