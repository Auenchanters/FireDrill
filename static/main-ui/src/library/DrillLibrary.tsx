import { ClearDemoButton } from '../ClearDemoButton';
import { Icon } from '../Icon';
import { useEffect, useRef, useState } from 'react';
import type { DrillScenario } from '@shared/types';
import { sampleSource } from '@shared/provenance';
import { validateScenario } from '@shared/validate';
import { draftDrillFromIncident, listIncidentIssues, publishDrill } from '../lib/api';
import type { IncidentIssueOption } from '../lib/types';

interface DrillLibraryProps {
  filter: string;
  onFilter: (filter: string) => void;
  incidentLabel: string;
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
    `✓ ${nodeCount} decision points`,
    `✓ ${rootFixes === 1 ? '1 resolution' : `${rootFixes} resolutions`}`,
    '✓ All paths validated',
    `✓ ${trapsWithBlast} ${trapsWithBlast === 1 ? 'disruptive action' : 'disruptive actions'}`,
    '✓ Diagnostic results included',
  ];
}

export function DrillLibrary({
  filter,
  onFilter,
  incidentLabel,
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
  const reviewTrigger = useRef<HTMLButtonElement | null>(null);
  const search = useRef<HTMLInputElement | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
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

  const query = filter.trim().toLowerCase();
  const visible = drills.filter(d => [d.drillId, d.title, d.serviceName, d.sourceIncidentId]
    .some(field => field.toLowerCase().includes(query)));

  // Follow a service link only when the originating control has disappeared.
  // Arrow-key tab navigation keeps focus on the tab itself.
  useEffect(() => {
    if (query && !loading && document.activeElement === document.body) search.current?.focus();
  }, [query, loading]);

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
      if (result.ok) {
        setReviewId(null);
        setInfoMsg(`${drillId} published. Start it here or in Simulation.`);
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
        onFilter('');
        setInfoMsg(`Draft ${res.drillId} saved from ${issueKey}. Preview the drill and review its content before publication.`);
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
        <div className="fd-section-msg info" role="status">
          <span style={{ whiteSpace: 'pre-wrap' }}>{infoMsg}</span>
          <button type="button" className="fd-btn" onClick={() => setInfoMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="fd-page-head">
        <div>
          <h2>Drill library</h2>
          <p role="status">{query ? `${visible.length} of ${drills.length} drills`
            : `${drills.length - draftCount} published · ${draftCount} ${draftCount === 1 ? 'draft' : 'drafts'}`}</p>
        </div>
        <div className="fd-actions">
          {canManage && <button type="button" className="fd-btn fd-btn-primary" disabled={busy}
            aria-expanded={pickerOpen} onClick={toggleIncidentPicker}>
            {pickerOpen ? 'Close incident picker' : 'Create drill from incident'}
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
          <p>Choose a resolved incident. Enter “Wrong move:” and “Verified fix:” on separate lines in the Jira description.</p>
          {loadingIssues ? (
            <div className="fd-skeleton" style={{ height: 42 }} />
          ) : error && incidentOptions.length === 0 ? null : incidentOptions.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
              No incident issues found. Use a Jira issue with the configured issue type or the label <code>{incidentLabel}</code>. Resolve it, then refresh this list.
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
                      {draftingKey === item.key ? 'Drafting…' : existing ? 'Create another draft' : 'Create draft'}
                      <span className="fd-sr-only"> for {item.key}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(drills.length > 0 || filter) && (
        <div className="fd-actions fd-search">
          <input ref={search} type="search" className="fd-input" value={filter} aria-label="Search drills"
            placeholder="Search by service, title, drill ID or issue" onChange={e => onFilter(e.target.value)} />
          {filter && <button type="button" className="fd-btn fd-btn-link" onClick={() => onFilter('')}>Clear search</button>}
        </div>
      )}

      {drills.length === 0 ? (
        loadError ? null : (
          <div className="fd-empty">
            <h3>No drills yet</h3>
            <p>
              {canManage ? 'Choose a resolved incident or load sample drills for everyone on this site.'
                : 'Ask a Jira administrator to publish a drill from an issue you can open.'}
            </p>
            {canManage && <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={demoBusy}
              onClick={() => void onLoadDemo()}
            >
              {demoBusy ? 'Loading samples…' : 'Load sample drills'}
            </button>}
          </div>
        )
      ) : (
        <div className="fd-drills">
          {!visible.length && <p role="status">No drills match your search. Try another service or issue key.</p>}
          {visible.map((drill) => {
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
                      {sampleSource(drill) && <span className="fd-pill fd-pill-info">Sample</span>}
                      <span className={`fd-pill ${isDraft ? 'fd-pill-warn' : 'fd-pill-success'}`}>
                        {isDraft ? 'Draft' : 'Published'}
                      </span>
                    </div>
                    <h3>{drill.title}</h3>
                    <p>{drill.serviceName} · Source {drill.sourceIncidentId} · Recovery target {drill.targetMttrMinutes} min</p>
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
                      <Icon name="play" /> {resume ? 'Resume' : isDraft ? 'Preview' : 'Start drill'}
                      <span className="fd-sr-only"> · {drill.title} ({drill.drillId})</span>
                    </button>
                    {isDraft && canManage && (
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        disabled={!validation.ok || busy}
                        aria-expanded={reviewId === drill.drillId}
                        onClick={e => {
                          reviewTrigger.current = e.currentTarget;
                          setReviewId(reviewId === drill.drillId ? null : drill.drillId);
                        }}
                      >
                        {reviewId === drill.drillId ? 'Close review' : 'Review for publication'}
                        <span className="fd-sr-only"> · {drill.title} ({drill.drillId})</span>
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

                {isDraft && canManage && reviewId === drill.drillId && (
                  <section className="fd-review" aria-label="Publication review">
                    <h4>Review {drill.drillId} before publishing</h4>
                    <p><strong>Alert</strong> · {drill.alert.text}</p>
                    <p><strong>Action to avoid</strong> · {drill.doNotRepeatWarning}</p>
                    <p><strong>Recorded resolution</strong> · {drill.verifiedFixSummary}</p>
                    {drill.runbookRef && <p><strong>Runbook</strong> · {drill.runbookRef}</p>}
                    <p><strong>Simulated dependencies</strong> · {drill.services.map(service =>
                      service.dependsOn.length ? `${service.name} → ${service.dependsOn.join(', ')}` : service.name).join(' · ')}</p>
                    <details>
                      <summary>Review all decisions and outcomes</summary>
                      {Object.values(drill.nodes).map(node => (
                        <div key={node.nodeId}>
                          <strong>{node.prompt}</strong>
                          <ul>{node.choices.map(c => <li key={c.id}>
                            {c.label} (+{c.timeCostMinutes} min) — {c.clueOrBlastMessage}
                          </li>)}</ul>
                        </div>
                      ))}
                    </details>
                    <p>{sampleSource(drill)
                      ? 'This sample will be visible across the site and will remain after the original samples are removed.'
                      : 'Anyone with access to the source can start this drill. Published guidance can appear in incident matches.'}
                      {' '}There is no unpublish action. To correct content, update the source and create a new draft.</p>
                    <div className="fd-actions">
                      <button type="button" className="fd-btn" disabled={busy} onClick={() => {
                        setReviewId(null);
                        reviewTrigger.current?.focus();
                      }} autoFocus>Cancel</button>
                      <button type="button" className="fd-btn fd-btn-primary" disabled={!validation.ok || busy}
                        onClick={() => void handlePublish(drill.drillId)}>
                        {busyId === drill.drillId ? 'Publishing…' : 'Publish drill'}
                      </button>
                    </div>
                  </section>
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
