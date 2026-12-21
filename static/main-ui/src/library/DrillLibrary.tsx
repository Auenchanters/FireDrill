import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { serializeDrillJson } from '@shared/customDrill';
import { sourceKey } from '@shared/lifecycle';
import { isCustomDrill, sampleSource } from '@shared/provenance';
import type { DrillScenario } from '@shared/types';
import { validateScenario } from '@shared/validate';
import { ClearDemoButton } from '../ClearDemoButton';
import { Icon } from '../Icon';
import { DrillSources } from '../SourceLinks';
import { draftDrillFromIncident, getFeedbackSummary, listDrills, listIncidentIssues, publishDrill, retireDrill } from '../lib/api';
import type { FeedbackSummary, IncidentIssueOption } from '../lib/types';
import { MiniTopology } from '../warroom/MiniTopology';

const ScenarioStudio = lazy(() =>
  import('./ScenarioStudio').then((mod) => ({ default: mod.ScenarioStudio })),
);

interface DrillLibraryProps {
  filter: string;
  onFilter: (filter: string) => void;
  incidentLabel: string;
  openPicker: boolean;
  onPickerOpened: () => void;
  openStudio?: boolean;
  studioService?: string | null;
  onStudioOpened?: () => void;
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
  openStudio = false,
  studioService = null,
  onStudioOpened,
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
  const [retiring, setRetiring] = useState<DrillScenario | null>(null);
  const [archive, setArchive] = useState<DrillScenario[] | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const retireDialog = useRef<HTMLDialogElement>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioSeed, setStudioSeed] = useState<DrillScenario | null>(null);
  const [activeStudioService, setActiveStudioService] = useState<string | null>(null);
  const [copiedJsonId, setCopiedJsonId] = useState<string | null>(null);
  const [facet, setFacet] = useState<'all' | 'published' | 'draft' | 'jira' | 'custom' | 'sample' | 'flagged'>('all');
  const [sevFilter, setSevFilter] = useState<'all' | 'Sev-1' | 'Sev-2' | 'Sev-3'>('all');
  const [sortBy, setSortBy] = useState<'id' | 'service' | 'newest'>('id');
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [incidentOptions, setIncidentOptions] = useState<IncidentIssueOption[]>([]);
  const [typedKey, setTypedKey] = useState('');
  const issueKey = typedKey.trim().toUpperCase();
  const knownIssue = incidentOptions.find((item) => item.key === issueKey);
  const existingDraft = drills.find((d) => d.status === 'draft' && d.sourceIncidentId === issueKey);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [draftingKey, setDraftingKey] = useState<string | null>(null);

  const busy = archiveBusy || demoBusy || busyId !== null || draftingKey !== null || loadingIssues;
  const draftCount = drills.filter((d) => d.status === 'draft').length;

  useEffect(() => {
    let active = true;
    void getFeedbackSummary({ targetKind: 'drill' })
      .then((rows: FeedbackSummary[]) => {
        if (!active) return;
        setFlaggedIds(new Set(rows.filter((r) => r.needsReview).map((r) => r.targetId)));
      })
      .catch(() => { /* feedback summary is advisory */ });
    return () => { active = false; };
  }, [drills.length]);

  const query = filter.trim().toLowerCase();
  const visible = drills
    .filter((d) => {
      if (query && ![d.drillId, d.title, d.serviceName, d.sourceIncidentId].some((field) => field.toLowerCase().includes(query))) {
        return false;
      }
      if (sevFilter !== 'all' && d.alert.severity !== sevFilter) return false;
      if (facet === 'published' && d.status !== 'published') return false;
      if (facet === 'draft' && d.status !== 'draft') return false;
      if (facet === 'jira' && sampleSource(d)) return false;
      if (facet === 'custom' && !isCustomDrill(d)) return false;
      if (facet === 'sample' && (!sampleSource(d) || isCustomDrill(d))) return false;
      if (facet === 'flagged' && !flaggedIds.has(d.drillId)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'service') return a.serviceName.localeCompare(b.serviceName) || a.drillId.localeCompare(b.drillId, 'en', { numeric: true });
      if (sortBy === 'newest') return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
      return a.drillId.localeCompare(b.drillId, 'en', { numeric: true });
    });

  // Follow a service link only when the originating control has disappeared.
  // Arrow-key tab navigation keeps focus on the tab itself.
  useEffect(() => {
    if (query && !loading && document.activeElement === document.body) search.current?.focus();
  }, [query, loading]);

  useEffect(() => {
    if (retiring) retireDialog.current?.showModal();
  }, [retiring]);

  async function showArchive() {
    if (archive) {
      setArchive(null);
      return;
    }
    setArchiveBusy(true);
    setError(null);
    try {
      setArchive(await listDrills({ status: 'retired' }));
    } catch {
      setError('Could not load retired drills. Check your administrator access.');
    } finally {
      setArchiveBusy(false);
    }
  }

  async function confirmRetire() {
    if (!retiring || busy) return;
    setBusyId(retiring.drillId);
    setError(null);
    setInfoMsg(null);
    try {
      const result = await retireDrill(retiring.drillId);
      if (!result.ok) throw new Error('That version is no longer available. Refresh the library.');
      setInfoMsg(`${retiring.drillId} retired. Saved attempts are preserved.`);
      setArchive(null);
      setRetiring(null);
      await onRefresh();
    } catch (e) {
      setRetiring(null);
      setError(e instanceof Error ? e.message : 'Unable to retire this drill.');
    } finally {
      setBusyId(null);
    }
  }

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
        setArchive(null);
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
    setStudioOpen(false);
    void loadIncidentOptions();
    onPickerOpened();
  }, [openPicker, canManage]);

  useEffect(() => {
    if (!openStudio || !canManage) return;
    setStudioSeed(null);
    setActiveStudioService(studioService ?? null);
    setStudioOpen(true);
    setPickerOpen(false);
    onStudioOpened?.();
  }, [openStudio, canManage, studioService]);

  function toggleIncidentPicker() {
    setTypedKey('');
    setPickerOpen(!pickerOpen);
    setError(null);
    if (!pickerOpen) void loadIncidentOptions();
  }

  async function refreshLibrary() {
    setArchive(null);
    setError(null);
    await onRefresh();
    if (pickerOpen) await loadIncidentOptions();
  }

  async function handleTurnIntoDrill(targetKey: string) {
    setDraftingKey(targetKey);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await draftDrillFromIncident({ issueKey: targetKey });
      if (res.ok) {
        setPickerOpen(false);
        setTypedKey('');
        onFilter('');
        setInfoMsg(`Draft ${res.drillId} saved from ${targetKey}. Preview the drill and review its content before publication.`);
        await onRefresh();
      } else {
        setError(`No draft saved for ${targetKey}:\n${res.errors.map((e) => `• ${e}`).join('\n')}`);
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
        <div className="fd-skeleton" style={{ height: 76 }} />
        <div className="fd-skeleton" style={{ height: 76 }} />
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="fd-section-msg error" role="alert">
          <span style={{ whiteSpace: 'pre-wrap' }}>{error} Refresh to check the current status before trying again.</span>
          <button type="button" className="fd-btn" disabled={busy} onClick={() => void refreshLibrary()}>
            Refresh status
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
          <p role="status">
            {query
              ? `${visible.length} of ${drills.length} drills`
              : `${drills.length - draftCount} published · ${draftCount} ${draftCount === 1 ? 'draft' : 'drafts'}`}
          </p>
        </div>
        <div className="fd-actions">
          {canManage && (
            <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={busy}
              aria-expanded={pickerOpen}
              onClick={toggleIncidentPicker}
            >
              {pickerOpen ? 'Close incident picker' : 'Create drill from incident'}
            </button>
          )}
          {canManage && (
            <button
              type="button"
              className="fd-btn"
              disabled={busy}
              aria-expanded={studioOpen}
              onClick={() => {
                setStudioSeed(null);
                setStudioOpen((open) => !open);
                setPickerOpen(false);
              }}
            >
              {studioOpen ? 'Close studio' : 'Build custom drill'}
            </button>
          )}
          <button type="button" className="fd-btn" disabled={busy} onClick={() => void refreshLibrary()}>
            <Icon name="refresh" size={14} /> Refresh
          </button>
          {canManage && (
            <button
              className="fd-btn"
              type="button"
              aria-expanded={archive !== null}
              disabled={busy}
              onClick={() => void showArchive()}
            >
              {archiveBusy ? 'Loading retired drills…' : archive ? 'Hide retired drills' : 'Retired drills'}
            </button>
          )}
          {canManage && demoMode && <ClearDemoButton busy={busy} onClear={onClearDemo} />}
        </div>
      </div>

      {canManage && archive && (
        <section className="fd-card fd-archive" aria-label="Retired drills">
          <h3>Retired drills</h3>
          {archive.length === 0 && <p>No retired or replaced drills yet.</p>}
          {archive.map((d) => (
            <div key={d.drillId}>
              <strong>
                <span className="fd-id">{d.drillId}</span> · {d.title}
              </strong>
              <p>
                {d.sourceIncidentId} · {d.superseded ? 'Superseded' : 'Retired'}
                {d.retiredAt && ' · ' + new Date(d.retiredAt).toLocaleDateString()}
              </p>
            </div>
          ))}
        </section>
      )}

      {canManage && retiring && (
        <dialog
          ref={retireDialog}
          className="fd-retire"
          aria-labelledby="retire-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
            else setRetiring(null);
          }}
        >
          <h3 id="retire-title">Retire {retiring.drillId}?</h3>
          <p><strong>{retiring.title}</strong></p>
          <p>
            This stops new attempts, removes this version from readiness and withdraws its guidance.
            Unfinished attempts cannot be submitted. Saved results stay on record.
          </p>
          <p>Publish a new draft from {retiring.sourceIncidentId} to replace it.</p>
          <div className="fd-actions">
            <button className="fd-btn" type="button" disabled={busy} onClick={() => setRetiring(null)}>Cancel</button>
            <button className="fd-btn fd-btn-danger" type="button" disabled={busy} onClick={() => void confirmRetire()}>
              {busy ? 'Retiring…' : 'Retire drill'}
            </button>
          </div>
        </dialog>
      )}

      {canManage && studioOpen && (
        <Suspense fallback={<div className="fd-skeleton" style={{ height: 280 }} />}>
          <ScenarioStudio
            key={studioSeed?.drillId ?? activeStudioService ?? 'starter'}
            initialDrill={studioSeed}
            initialService={activeStudioService}
            onClose={() => { setStudioOpen(false); setStudioSeed(null); setActiveStudioService(null); }}
            onSaved={async (drillId, title) => {
              setStudioOpen(false);
              setStudioSeed(null);
              setActiveStudioService(null);
              onFilter('');
              setInfoMsg(`Custom draft ${drillId} (${title}) saved. Preview and review it before publishing.`);
              await onRefresh();
            }}
          />
        </Suspense>
      )}

      {pickerOpen && (
        <div className="fd-card fd-picker">
          <h3>Choose a Jira incident</h3>
          <p>
            Choose a resolved incident or enter its Jira key. Include “Wrong move:” and “Verified fix:” on separate lines in the Jira description.
          </p>
          <form
            className="fd-actions fd-search"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy && canManage && knownIssue?.resolved !== false && /^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) {
                void handleTurnIntoDrill(issueKey);
              }
            }}
          >
            <input
              className="fd-input fd-key-input"
              aria-label="Jira issue key"
              placeholder="Issue key, e.g. OPS-123"
              value={typedKey}
              onChange={(e) => setTypedKey(e.target.value)}
              maxLength={100}
              disabled={busy}
              required
              pattern="[A-Za-z][A-Za-z0-9_]*-[0-9]+"
              title="Enter an issue key such as OPS-123"
            />
            <button type="submit" className="fd-btn" disabled={busy || !issueKey || knownIssue?.resolved === false}>
              {existingDraft ? 'Draft another version by key' : 'Draft by key'}
            </button>
            {knownIssue?.resolved === false && <span role="status">Move {issueKey} to Done in Jira first.</span>}
            {existingDraft && <span role="status">Existing draft: {existingDraft.drillId}</span>}
          </form>
          <p className="fd-help">The list shows up to 30 recently updated incidents, including open issues.</p>
          {loadingIssues ? (
            <div className="fd-skeleton" style={{ height: 48 }} />
          ) : error && incidentOptions.length === 0 ? null : incidentOptions.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--fd-text-subtle)' }}>
              No incident issues found. Use a Jira issue with the configured issue type or the label <code>{incidentLabel}</code>. Resolve it, then refresh this list.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {incidentOptions.map((item) => {
                const existing = drills.find(
                  (drill) => drill.status === 'draft' && drill.sourceIncidentId === item.key,
                );
                return (
                  <div className="fd-incident-row" key={item.key}>
                    <div>
                      <div className="fd-actions" style={{ gap: 8, marginBottom: 3 }}>
                        <span className="fd-incident-key">{item.key}</span>
                        <span className={`fd-pill ${item.resolved ? 'fd-pill-success' : 'fd-pill-warn'}`}>
                          {item.resolved ? 'Resolved' : 'Open'}
                        </span>
                      </div>
                      <div>{item.summary}</div>
                      {!item.resolved && <p className="fd-help" style={{ margin: '4px 0 0' }}>Move this incident to Done in Jira to create a drill.</p>}
                      {existing && <p className="fd-status-ok" style={{ margin: '4px 0 0' }}>Existing draft: {existing.drillId}</p>}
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
        <div className="fd-library-filters">
          <div className="fd-actions fd-search">
            <input
              ref={search}
              type="search"
              className="fd-input"
              value={filter}
              aria-label="Search drills"
              placeholder="Search by service, title, drill ID or issue"
              onChange={(e) => onFilter(e.target.value)}
            />
            <select
              className="fd-select fd-filter-select"
              aria-label="Filter by severity"
              value={sevFilter}
              onChange={(e) => setSevFilter(e.target.value as typeof sevFilter)}
            >
              <option value="all">All severities</option>
              <option value="Sev-1">Sev-1</option>
              <option value="Sev-2">Sev-2</option>
              <option value="Sev-3">Sev-3</option>
            </select>
            <select
              className="fd-select fd-filter-select"
              aria-label="Sort drills"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            >
              <option value="id">Sort: ID</option>
              <option value="service">Sort: Service</option>
              <option value="newest">Sort: Newest</option>
            </select>
            {(filter || facet !== 'all' || sevFilter !== 'all') && (
              <button
                type="button"
                className="fd-btn fd-btn-link"
                onClick={() => {
                  onFilter('');
                  setFacet('all');
                  setSevFilter('all');
                }}
              >
                Clear search
              </button>
            )}
          </div>
          <div className="fd-actions fd-facets" role="group" aria-label="Filter drills by category">
            {([
              ['all', 'All'],
              ['published', 'Published'],
              ['draft', 'Drafts'],
              ['jira', 'Jira'],
              ['custom', 'Custom'],
              ['sample', 'Sample'],
              ['flagged', 'Flagged'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`fd-btn fd-facet-btn${facet === key ? ' fd-btn-primary' : ''}`}
                aria-pressed={facet === key}
                onClick={() => setFacet(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {drills.length === 0 ? (
        loadError ? null : (
          <div className="fd-empty">
            <h3>No drills yet</h3>
            <p>
              {canManage
                ? 'Choose a resolved incident or load sample drills for everyone on this site.'
                : 'Ask a Jira administrator to publish a drill from an issue you can open.'}
            </p>
            {canManage && (
              <button
                type="button"
                className="fd-btn fd-btn-primary"
                disabled={demoBusy}
                onClick={() => void onLoadDemo()}
              >
                {demoBusy ? 'Loading samples…' : 'Load sample drills'}
              </button>
            )}
          </div>
        )
      ) : (
        <div className="fd-drills">
          {!visible.length && <p role="status">No drills match your search. Try another service or issue key.</p>}
          {visible.map((drill, idx) => {
            const isDraft = drill.status === 'draft';
            const isLegacyNoPageId =
              !sampleSource(drill) &&
              !drill.sourcePageId &&
              (drill.createdBy === 'rovo' || Date.parse(drill.createdAt) < Date.parse('2026-12-16T00:00:00Z'));
            const replacement =
              isDraft && drills.find((d) => d.status === 'published' && sourceKey(d) === sourceKey(drill));
            const resume = activeDrillId === drill.drillId;
            const validation = isDraft ? validateScenario(drill) : { ok: true, errors: [] };
            const ticks = isDraft ? summarizeDraftTicks(drill) : [];

            return (
              <div
                className={`fd-card fd-drill fd-enter-up${isDraft ? ' fd-draft' : ''}`}
                key={drill.drillId}
                style={{ animationDelay: `${Math.min(idx * 35, 160)}ms` }}
              >
                <div className="fd-drill-row">
                  <div className="fd-drill-main">
                    <MiniTopology
                      primaryService={drill.serviceName}
                      services={drill.services}
                      initialDegraded={drill.initialDegraded}
                      variant="compact"
                    />
                    <div className="fd-drill-copy">
                      <div className="fd-actions">
                        <span className="fd-id">{drill.drillId}</span>
                        {isCustomDrill(drill) ? (
                          <span className="fd-pill fd-pill-info">Custom</span>
                        ) : sampleSource(drill) ? (
                          <span className="fd-pill fd-pill-info">Sample</span>
                        ) : null}
                        <span className={`fd-pill ${isDraft ? 'fd-pill-warn' : 'fd-pill-success'}`}>
                          {isDraft ? 'Draft' : 'Published'}
                        </span>
                        {isLegacyNoPageId && (
                          <span
                            className="fd-pill fd-pill-warn"
                            title="Pre-FD-062 drill without a recorded Confluence page ID. Verify Confluence access or re-draft."
                          >
                            Legacy source
                          </span>
                        )}
                        {flaggedIds.has(drill.drillId) && (
                          <span
                            className="fd-pill fd-pill-warn"
                            title="Multiple responders flagged this drill's fix as outdated."
                          >
                            Review needed
                          </span>
                        )}
                      </div>
                      <h3>{drill.title}</h3>
                      <p>
                        {drill.serviceName} · Source {drill.sourceIncidentId} · Recovery target {drill.targetMttrMinutes} min
                      </p>
                      <DrillSources drill={drill} />
                    </div>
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
                      <Icon name="play" size={14} /> {resume ? 'Resume' : isDraft ? 'Preview' : 'Start drill'}
                      <span className="fd-sr-only"> · {drill.title} ({drill.drillId})</span>
                    </button>
                    {canManage && (isDraft || isCustomDrill(drill)) && (
                      <button
                        type="button"
                        className="fd-btn fd-btn-link"
                        disabled={busy}
                        onClick={() => {
                          setStudioSeed(drill);
                          setStudioOpen(true);
                          setPickerOpen(false);
                        }}
                      >
                        Edit as draft <span className="fd-sr-only"> · {drill.drillId}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="fd-btn fd-btn-link"
                      disabled={busy}
                      onClick={async () => {
                        const json = serializeDrillJson(drill);
                        try {
                          await navigator.clipboard.writeText(json);
                          setCopiedJsonId(drill.drillId);
                          window.setTimeout(() => setCopiedJsonId((id) => (id === drill.drillId ? null : id)), 2200);
                        } catch {
                          setStudioSeed(drill);
                          setStudioOpen(true);
                        }
                      }}
                    >
                      {copiedJsonId === drill.drillId ? 'JSON copied' : 'Export JSON'}
                      <span className="fd-sr-only"> · {drill.drillId}</span>
                    </button>
                    {!isDraft && canManage && drill.createdBy !== 'demo' && (
                      <button
                        className="fd-btn fd-btn-link"
                        type="button"
                        disabled={busy}
                        onClick={() => setRetiring(drill)}
                      >
                        Retire <span className="fd-sr-only">{drill.drillId}</span>
                      </button>
                    )}
                    {isDraft && canManage && (
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        disabled={!validation.ok || busy}
                        aria-expanded={reviewId === drill.drillId}
                        onClick={(e) => {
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
                    <div className="fd-review-grid">
                      <div>
                        <p><strong>Alert</strong> · {drill.alert.text}</p>
                        <p><strong>Action to avoid</strong> · {drill.doNotRepeatWarning}</p>
                        <p><strong>Recorded resolution</strong> · {drill.verifiedFixSummary}</p>
                        {drill.runbookRef && <p><strong>Runbook</strong> · {drill.runbookRef}</p>}
                        <p>
                          <strong>Simulated dependencies</strong> ·{' '}
                          {drill.services
                            .map((service) =>
                              service.dependsOn.length
                                ? `${service.name} → ${service.dependsOn.join(', ')}`
                                : service.name,
                            )
                            .join(' · ')}
                        </p>
                      </div>
                      <MiniTopology
                        primaryService={drill.serviceName}
                        services={drill.services}
                        initialDegraded={drill.initialDegraded}
                        variant="review"
                      />
                    </div>
                    <p>
                      Check the generated dependencies and decisions against the incident record.
                      {!sampleSource(drill) && (
                        <>
                          {' '}To correct the map, edit the Jira description and create a new draft.
                          Use a line such as <code>Services: checkout-api depends on redis-cache</code>.
                        </>
                      )}
                    </p>
                    <details>
                      <summary>Review all decisions and outcomes</summary>
                      {Object.values(drill.nodes).map((node) => (
                        <div key={node.nodeId}>
                          <strong>{node.prompt}</strong>
                          <ul>
                            {node.choices.map((c) => (
                              <li key={c.id}>
                                {c.label} (+{c.timeCostMinutes} min) — {c.clueOrBlastMessage}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </details>
                    <p>
                      {sampleSource(drill)
                        ? 'This sample will be visible across the site and will remain after the original samples are removed.'
                        : 'Anyone with access to the source can start this drill. Published guidance can appear in incident matches.'}{' '}
                      Administrators can retire a published drill. Saved results are retained.
                    </p>
                    {replacement && (
                      <p className="fd-replace">
                        Publishing will supersede {replacement.drillId}. That version will no longer accept attempts or contribute to coverage.
                      </p>
                    )}
                    <div className="fd-actions">
                      <button
                        type="button"
                        className="fd-btn"
                        disabled={busy}
                        onClick={() => {
                          setReviewId(null);
                          reviewTrigger.current?.focus();
                        }}
                        autoFocus
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="fd-btn fd-btn-primary"
                        disabled={!validation.ok || busy}
                        onClick={() => void handlePublish(drill.drillId)}
                      >
                        {busyId === drill.drillId ? 'Publishing…' : 'Publish drill'}
                      </button>
                    </div>
                  </section>
                )}

                {isDraft && (
                  <ul className={`fd-checks ${validation.ok ? 'fd-status-ok' : 'fd-status-err'}`}>
                    {ticks.map((tick, index) => (
                      <li key={index}>{tick}</li>
                    ))}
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
