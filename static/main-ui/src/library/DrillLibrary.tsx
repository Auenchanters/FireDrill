import { useState } from 'react';
import type { DrillScenario } from '@shared/types';
import { validateScenario } from '@shared/validate';
import { draftDrillFromIncident, listIncidentIssues, publishDrill } from '../lib/api';
import type { IncidentIssueOption } from '../lib/types';

interface DrillLibraryProps {
  drills: DrillScenario[];
  loading: boolean;
  error?: string | null;
  demoMode: boolean;
  demoBusy?: boolean;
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
  drills,
  loading,
  error: loadError,
  demoMode,
  demoBusy = false,
  onPlayDrill,
  onRefresh,
  onLoadDemo,
  onClearDemo,
}: DrillLibraryProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [incidentOptions, setIncidentOptions] = useState<IncidentIssueOption[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [draftingKey, setDraftingKey] = useState<string | null>(null);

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

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>Drill Library</h2>
          <div style={{ fontSize: 12.5, color: 'var(--fd-text-subtlest)' }}>
            FireDrill drafts a drill from your incident's own text and checks every rule. You review and publish.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="fd-btn fd-btn-primary"
            disabled={loadingIssues || draftingKey !== null}
            onClick={toggleIncidentPicker}
          >
            + New drill from an incident
          </button>
          <button type="button" className="fd-btn" disabled={loadingIssues || draftingKey !== null} onClick={() => void refreshLibrary()}>
            Refresh
          </button>
          {demoMode && (
            <button
              type="button"
              className="fd-btn fd-btn-link"
              disabled={demoBusy}
              onClick={() => void onClearDemo()}
            >
              {demoBusy ? 'Clearing…' : 'Clear demo data'}
            </button>
          )}
        </div>
      </div>

      {pickerOpen && (
        <div className="fd-card" style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            Pick a Jira incident to turn into a FireDrill draft
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--fd-text-subtle)', marginBottom: 10 }}>
            Give "Wrong move:" and "Verified fix:" different actions. Put the fix on its own line, separate from who resolved the incident.
          </div>
          {loadingIssues ? (
            <div className="fd-skeleton" style={{ height: 42 }} />
          ) : error && incidentOptions.length === 0 ? null : incidentOptions.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
              No incident issues found yet. Add the configured incident label (default{' '}
              <code>incident</code>) to any Jira issue or load demo drills.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {incidentOptions.map((item) => (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    border: '1px solid var(--fd-border)',
                    borderRadius: 6,
                    gap: 10,
                  }}
                >
                  <div>
                    <strong>{item.key}</strong> · {item.summary}
                  </div>
                  <button
                    type="button"
                    className="fd-btn fd-btn-primary"
                    disabled={draftingKey !== null}
                    onClick={() => void handleTurnIntoDrill(item.key)}
                  >
                    {draftingKey === item.key ? 'Drafting…' : 'Turn into drill'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {drills.length === 0 ? (
        loadError ? null : (
          <div className="fd-empty">
            <h3>No drills yet</h3>
            <p>
              Seed three realistic outage drills to test the War Room immediately, or draft one from your own Jira incident.
            </p>
            <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={demoBusy}
              onClick={() => void onLoadDemo()}
            >
              {demoBusy ? 'Loading demo drills…' : 'Load Demo Drills'}
            </button>
          </div>
        )
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {drills.map((drill) => {
            const isDraft = drill.status === 'draft';
            const validation = isDraft ? validateScenario(drill) : { ok: true, errors: [] };
            const ticks = isDraft ? summarizeDraftTicks(drill) : [];

            return (
              <div className="fd-card" key={drill.drillId}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{drill.drillId}</strong>
                      <span>· {drill.title}</span>
                      <span className="fd-pill fd-pill-info">{drill.serviceName}</span>
                      {isDraft ? (
                        <span className="fd-pill fd-pill-warn">
                          Draft
                        </span>
                      ) : (
                        <span className="fd-pill fd-pill-success">Published</span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--fd-text-subtlest)', marginTop: 4 }}>
                      Source: {drill.sourceIncidentId} · Target MTTR: {drill.targetMttrMinutes} min
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {isDraft ? (
                      <>
                        <button
                          type="button"
                          className="fd-btn"
                          onClick={() => onPlayDrill(drill)}
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          className="fd-btn fd-btn-primary"
                          disabled={!validation.ok || busyId === drill.drillId}
                          onClick={() => void handlePublish(drill.drillId)}
                        >
                          {busyId === drill.drillId ? 'Publishing…' : 'Publish'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        onClick={() => onPlayDrill(drill)}
                      >
                        Play
                      </button>
                    )}
                  </div>
                </div>

                {isDraft && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px solid var(--fd-border)',
                      fontSize: 12.5,
                      color: validation.ok
                        ? 'var(--fd-success-text)'
                        : 'var(--fd-danger-text)',
                    }}
                  >
                    {ticks.join(' · ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
