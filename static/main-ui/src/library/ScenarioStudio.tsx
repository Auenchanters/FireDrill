import { useMemo, useState } from 'react';
import {
  buildCustomScenario,
  parseFreeformScenario,
  parseImportedDrill,
  serializeDrillJson,
} from '@shared/customDrill';
import { startState } from '@shared/engine';
import type { ChoiceType, DrillChoice, DrillNode, DrillScenario, DrillService } from '@shared/types';
import { validateScenario } from '@shared/validate';
import { saveCustomDrill } from '../lib/api';
import { BlastMap } from '../warroom/BlastMap';

interface ScenarioStudioProps {
  initialDrill?: DrillScenario | null;
  initialService?: string | null;
  onSaved: (drillId: string, title: string) => Promise<void>;
  onClose: () => void;
}

function makeStarterScenario(initialService?: string | null): DrillScenario {
  const svc = initialService?.trim() && /^[a-z0-9][a-z0-9._-]{0,59}$/i.test(initialService.trim())
    ? initialService.trim()
    : 'edge-api';
  const createdAt = new Date().toISOString();
  const res = buildCustomScenario(
    {
      title: svc === 'edge-api'
        ? 'Cache latency spike after config deploy'
        : `${svc}: latency spike after config deploy`,
      serviceName: svc,
      severity: 'Sev-2',
      targetMttrMinutes: 10,
      alertText: `${svc} p95 latency climbed to 3.2s with timeout errors spiking`,
      symptoms: 'Connection pool saturated after retry policy update',
      cause: 'Retries fired in lockstep without backoff jitter',
      wrongMove: 'Restarted primary-db under load, dropping active writes',
      trapAffectedServices: ['primary-db', 'orders-worker'],
      verifiedFix: 'Enable retry jitter and cap retry attempts to 2',
      runbookRef: `RB-${svc}`,
      services: [
        { name: svc, dependsOn: ['cache-redis', 'primary-db'] },
        { name: 'cache-redis', dependsOn: [] },
        { name: 'primary-db', dependsOn: [] },
        { name: 'orders-worker', dependsOn: ['primary-db'] },
      ],
    },
    { drillId: 'DRILL-000', sourceIncidentId: 'CUSTOM-DRAFT', createdAt },
  );
  if (res.ok) return res.scenario;
  throw new Error('Starter scenario failed validation.');
}

export function ScenarioStudio({ initialDrill, initialService, onSaved, onClose }: ScenarioStudioProps) {
  const [pane, setPane] = useState<'paste' | 'details' | 'decisions'>(initialDrill || initialService ? 'details' : 'paste');
  const [scenario, setScenario] = useState<DrillScenario>(() =>
    initialDrill
      ? JSON.parse(JSON.stringify({ ...initialDrill, drillId: 'DRILL-000', status: 'draft', createdBy: 'human', sampleSource: true }))
      : makeStarterScenario(initialService),
  );
  const [pasteText, setPasteText] = useState('');
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const [newServiceName, setNewServiceName] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [exportCopied, setExportCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const validation = useMemo(() => validateScenario(scenario), [scenario]);
  const previewStatus = useMemo(() => {
    try {
      return startState(scenario).serviceStatus;
    } catch {
      return {};
    }
  }, [scenario]);

  const nodeIds = Object.keys(scenario.nodes);

  function applyQuickPaste() {
    setPasteNote(null);
    if (!pasteText.trim()) {
      setPasteNote('Paste logs, a Slack thread, or a short outage description first.');
      return;
    }
    const parsed = parseFreeformScenario(pasteText);
    const form = {
      ...parsed.form,
      wrongMove: parsed.form.wrongMove || `Restarted ${parsed.form.serviceName} before inspecting metrics`,
      verifiedFix: parsed.form.verifiedFix || `Revert the failing change on ${parsed.form.serviceName} and verify recovery`,
      alertText: parsed.form.alertText || `${parsed.form.serviceName} elevated errors reported`,
    };
    const built = buildCustomScenario(form, {
      drillId: 'DRILL-000',
      sourceIncidentId: initialDrill?.sourceIncidentId?.startsWith('CUSTOM-')
        ? initialDrill.sourceIncidentId
        : 'CUSTOM-DRAFT',
      createdAt: new Date().toISOString(),
    });
    if (built.ok) {
      setScenario(built.scenario);
      const missingText =
        parsed.missingFields.length > 0
          ? ` Confirm the auto-filled ${parsed.missingFields.join(', ')} in Details & Decisions.`
          : ' All fields parsed cleanly.';
      setPasteNote(
        `Detected ${parsed.detectedServices.length || 1} service(s)${parsed.detectedErrors.length ? ` and ${parsed.detectedErrors.join(', ')}` : ''}.${missingText}`,
      );
      setPane('details');
    } else {
      setPasteNote(built.errors.join(' '));
    }
  }

  function addService() {
    const clean = newServiceName.trim().replace(/[^\w.-]/g, '').slice(0, 40);
    if (!clean || scenario.services.length >= 6) return;
    if (scenario.services.some((s) => s.name.toLowerCase() === clean.toLowerCase())) return;
    setScenario((prev) => ({
      ...prev,
      services: [...prev.services, { name: clean, dependsOn: [] }],
    }));
    setNewServiceName('');
  }

  function removeService(name: string) {
    if (name === scenario.serviceName || scenario.services.length <= 1) return;
    setScenario((prev) => {
      const services = prev.services
        .filter((s) => s.name !== name)
        .map((s) => ({ ...s, dependsOn: s.dependsOn.filter((d) => d !== name) }));
      const nodes: Record<string, DrillNode> = {};
      for (const [k, node] of Object.entries(prev.nodes)) {
        nodes[k] = {
          ...node,
          choices: node.choices.map((c) => {
            if (c.outcomeType !== 'cascade_trap') return c;
            const remaining = c.affectedServices.filter((s) => s !== name);
            return { ...c, affectedServices: remaining.length ? remaining : [prev.serviceName] };
          }),
        };
      }
      return {
        ...prev,
        services,
        initialDegraded: prev.initialDegraded.filter((s) => s !== name),
        nodes,
      };
    });
  }

  function toggleDependency(svcName: string, depName: string) {
    setScenario((prev) => ({
      ...prev,
      services: prev.services.map((s) => {
        if (s.name !== svcName) return s;
        const has = s.dependsOn.includes(depName);
        return {
          ...s,
          dependsOn: has ? s.dependsOn.filter((d) => d !== depName) : [...s.dependsOn, depName],
        };
      }),
    }));
  }

  function updateNode(nodeId: string, patch: Partial<DrillNode>) {
    setScenario((prev) => ({
      ...prev,
      nodes: { ...prev.nodes, [nodeId]: { ...prev.nodes[nodeId], ...patch } },
    }));
  }

  function updateChoice(nodeId: string, choiceIdx: number, patch: Partial<DrillChoice>) {
    setScenario((prev) => {
      const node = prev.nodes[nodeId];
      if (!node) return prev;
      const choices = node.choices.map((c, idx) => {
        if (idx !== choiceIdx) return c;
        const next: DrillChoice = { ...c, ...patch };
        if (patch.outcomeType === 'root_fix') {
          next.nextNodeId = null;
          next.affectedServices = [];
          next.timeCostMinutes = Math.max(1, Math.min(5, next.timeCostMinutes));
        } else if (patch.outcomeType === 'cascade_trap') {
          next.nextNodeId = next.nextNodeId ?? nodeId;
          next.affectedServices = next.affectedServices.length ? next.affectedServices : [prev.serviceName];
          next.timeCostMinutes = Math.max(10, Math.min(20, next.timeCostMinutes));
        } else if (patch.outcomeType === 'diagnostic') {
          next.nextNodeId = next.nextNodeId ?? nodeId;
          next.affectedServices = [];
          next.timeCostMinutes = Math.max(1, Math.min(5, next.timeCostMinutes));
        }
        return next;
      });
      return { ...prev, nodes: { ...prev.nodes, [nodeId]: { ...node, choices } } };
    });
  }

  function addChoice(nodeId: string) {
    const node = scenario.nodes[nodeId];
    if (!node || node.choices.length >= 4) return;
    const id = `c_${nodeId}_${Date.now().toString(36).slice(-4)}`;
    updateNode(nodeId, {
      choices: [
        ...node.choices,
        {
          id,
          label: `Check ${scenario.serviceName} logs (${node.choices.length + 1})`,
          outcomeType: 'diagnostic',
          timeCostMinutes: 2,
          clueOrBlastMessage: `Logs confirm elevated latency on ${scenario.serviceName} with no recent deploy.`,
          affectedServices: [],
          nextNodeId: nodeId,
        },
      ],
    });
  }

  function removeChoice(nodeId: string, choiceIdx: number) {
    const node = scenario.nodes[nodeId];
    if (!node || node.choices.length <= 2) return;
    updateNode(nodeId, { choices: node.choices.filter((_, idx) => idx !== choiceIdx) });
  }

  function addNode() {
    if (nodeIds.length >= 6) return;
    let n = nodeIds.length + 1;
    while (scenario.nodes[`n${n}`]) n += 1;
    const nodeId = `n${n}`;
    const nextTarget = nodeIds[nodeIds.length - 1] ?? scenario.startNodeId;
    const newNode: DrillNode = {
      nodeId,
      prompt: `Decision point ${n}: how do you narrow down the cause on ${scenario.serviceName}?`,
      choices: [
        {
          id: `c${n}a`,
          label: `Inspect ${scenario.serviceName} telemetry`,
          outcomeType: 'diagnostic',
          timeCostMinutes: 2,
          clueOrBlastMessage: `Metrics isolate the fault inside ${scenario.serviceName} dependencies.`,
          affectedServices: [],
          nextNodeId: nextTarget,
        },
        {
          id: `c${n}b`,
          label: `Wait for ${scenario.serviceName} to settle`,
          outcomeType: 'diagnostic',
          timeCostMinutes: 3,
          clueOrBlastMessage: `Error rates remain high on ${scenario.serviceName} after waiting.`,
          affectedServices: [],
          nextNodeId: nodeId,
        },
      ],
    };
    setScenario((prev) => ({
      ...prev,
      nodes: { ...prev.nodes, [nodeId]: newNode },
    }));
  }

  function removeNode(nodeId: string) {
    if (nodeId === scenario.startNodeId || nodeIds.length <= 2) return;
    setScenario((prev) => {
      const remaining = Object.keys(prev.nodes).filter((k) => k !== nodeId);
      const fallback = remaining[0];
      const nextNodes: Record<string, DrillNode> = {};
      for (const k of remaining) {
        const node = prev.nodes[k];
        nextNodes[k] = {
          ...node,
          choices: node.choices.map((c) =>
            c.nextNodeId === nodeId ? { ...c, nextNodeId: fallback } : c,
          ),
        };
      }
      return { ...prev, nodes: nextNodes };
    });
  }

  async function handleExport() {
    const json = serializeDrillJson(scenario);
    try {
      await navigator.clipboard.writeText(json);
      setExportCopied(true);
      window.setTimeout(() => setExportCopied(false), 2200);
    } catch {
      setImportOpen(true);
      setImportText(json);
    }
  }

  function handleImport() {
    setImportError(null);
    const res = parseImportedDrill(importText, { drillId: 'DRILL-000' });
    if (!res.ok) {
      setImportError(res.errors.join(' '));
      return;
    }
    setScenario(res.scenario);
    setImportOpen(false);
    setImportText('');
    setPane('details');
  }

  async function handleSaveDraft() {
    if (!validation.ok || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const replaceSourceId = initialDrill?.sourceIncidentId?.startsWith('CUSTOM-')
        ? initialDrill.sourceIncidentId
        : undefined;
      const res = await saveCustomDrill({
        scenario: scenario as unknown as Record<string, unknown>,
        replaceSourceId,
      });
      if (!res.ok) {
        setSaveError(res.errors.join(' '));
        return;
      }
      await onSaved(res.drillId, res.title);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save custom drill.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="fd-card fd-studio" aria-label="Custom scenario studio">
      <div className="fd-page-head" style={{ marginBottom: 12 }}>
        <div>
          <h3>{initialDrill ? `Edit ${initialDrill.drillId} as new draft` : 'Custom scenario studio'}</h3>
          <p className="fd-help" style={{ margin: '4px 0 0' }}>
            Build or import a drill without a Jira ticket. Custom drills stay isolated from real Jira incident matching and Live Mode.
          </p>
        </div>
        <div className="fd-actions">
          <button type="button" className="fd-btn" onClick={() => void handleExport()}>
            {exportCopied ? 'JSON copied!' : 'Export JSON'}
          </button>
          <button type="button" className="fd-btn" onClick={() => setImportOpen((o) => !o)}>
            {importOpen ? 'Close import' : 'Import JSON'}
          </button>
          <button type="button" className="fd-btn" onClick={onClose}>
            Close studio
          </button>
        </div>
      </div>

      {importOpen && (
        <div className="fd-studio-import">
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>Drills-as-Code JSON (max 64 KB)</span>
            <textarea
              className="fd-input fd-textarea"
              rows={5}
              placeholder="Paste exported FireDrill JSON here…"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
          </label>
          {importError && <p className="fd-status-err" role="alert">{importError}</p>}
          <div className="fd-actions">
            <button type="button" className="fd-btn fd-btn-primary" onClick={handleImport}>
              Load JSON into studio
            </button>
          </div>
        </div>
      )}

      <div className="fd-studio-grid">
        <div className="fd-studio-editor">
          <div className="fd-actions" role="tablist" aria-label="Scenario studio steps">
            {([
              ['paste', '1. Quick paste'],
              ['details', '2. Details & services'],
              ['decisions', '3. Decisions & outcomes'],
            ] as const).map(([key, label], idx, tabs) => (
              <button
                key={key}
                id={`studio-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={pane === key}
                aria-controls={`studio-panel-${key}`}
                tabIndex={pane === key ? 0 : -1}
                className={`fd-btn${pane === key ? ' fd-btn-primary' : ''}`}
                onClick={() => setPane(key)}
                onKeyDown={(e) => {
                  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                  const target = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : idx + step;
                  if (target === idx || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
                  e.preventDefault();
                  const [next] = tabs[(target + tabs.length) % tabs.length];
                  setPane(next);
                  document.getElementById(`studio-tab-${next}`)?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {pane === 'paste' && (
            <div id="studio-panel-paste" role="tabpanel" aria-labelledby="studio-tab-paste" className="fd-studio-pane">
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>Paste logs, Slack thread, or outage description</span>
                <textarea
                  className="fd-input fd-textarea"
                  rows={6}
                  placeholder="Example: What if cache-redis drops during checkout peak? Wrong move: Restarted primary-db. Verified fix: Enable fallback cache mode."
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
              </label>
              <div className="fd-actions">
                <button type="button" className="fd-btn fd-btn-primary" onClick={applyQuickPaste}>
                  Generate editable draft
                </button>
                <button type="button" className="fd-btn" onClick={() => setPane('details')}>
                  Start from template
                </button>
              </div>
              {pasteNote && <p className="fd-help" role="status">{pasteNote}</p>}
            </div>
          )}

          {pane === 'details' && (
            <div id="studio-panel-details" role="tabpanel" aria-labelledby="studio-tab-details" className="fd-studio-pane">
              <label className="fd-studio-field">
                <span>Drill title</span>
                <input
                  className="fd-input"
                  maxLength={120}
                  value={scenario.title}
                  onChange={(e) => setScenario((p) => ({ ...p, title: e.target.value }))}
                />
              </label>
              <div className="fd-fields">
                <label className="fd-studio-field">
                  <span>Primary service</span>
                  <select
                    className="fd-select"
                    value={scenario.serviceName}
                    onChange={(e) => setScenario((p) => ({ ...p, serviceName: e.target.value }))}
                  >
                    {scenario.services.map((s) => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label className="fd-studio-field">
                  <span>Severity</span>
                  <select
                    className="fd-select"
                    value={scenario.alert.severity}
                    onChange={(e) =>
                      setScenario((p) => ({
                        ...p,
                        alert: { ...p.alert, severity: e.target.value as 'Sev-1' | 'Sev-2' | 'Sev-3' },
                      }))
                    }
                  >
                    <option value="Sev-1">Sev-1</option>
                    <option value="Sev-2">Sev-2</option>
                    <option value="Sev-3">Sev-3</option>
                  </select>
                </label>
              </div>
              <div className="fd-fields">
                <label className="fd-studio-field">
                  <span>Target MTTR (5–30 min)</span>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    className="fd-input"
                    value={scenario.targetMttrMinutes}
                    onChange={(e) =>
                      setScenario((p) => ({ ...p, targetMttrMinutes: Number(e.target.value) || 10 }))
                    }
                  />
                </label>
                <label className="fd-studio-field">
                  <span>Runbook reference (optional)</span>
                  <input
                    className="fd-input"
                    maxLength={120}
                    value={scenario.runbookRef ?? ''}
                    onChange={(e) =>
                      setScenario((p) => ({
                        ...p,
                        runbookRef: e.target.value.trim() ? e.target.value : undefined,
                      }))
                    }
                  />
                </label>
              </div>
              <label className="fd-studio-field">
                <span>Opening alert text</span>
                <textarea
                  className="fd-input fd-textarea"
                  rows={2}
                  maxLength={200}
                  value={scenario.alert.text}
                  onChange={(e) =>
                    setScenario((p) => ({ ...p, alert: { ...p.alert, text: e.target.value } }))
                  }
                />
              </label>
              <label className="fd-studio-field">
                <span>Action to avoid (warning)</span>
                <input
                  className="fd-input"
                  value={scenario.doNotRepeatWarning}
                  onChange={(e) => setScenario((p) => ({ ...p, doNotRepeatWarning: e.target.value }))}
                />
              </label>
              <label className="fd-studio-field">
                <span>Verified resolution summary</span>
                <input
                  className="fd-input"
                  value={scenario.verifiedFixSummary}
                  onChange={(e) => setScenario((p) => ({ ...p, verifiedFixSummary: e.target.value }))}
                />
              </label>

              <div className="fd-studio-services">
                <strong>Service dependency map ({scenario.services.length}/6)</strong>
                <div className="fd-actions">
                  <input
                    className="fd-input"
                    placeholder="Add service (e.g. billing-api)"
                    aria-label="New service name"
                    value={newServiceName}
                    disabled={scenario.services.length >= 6}
                    onChange={(e) => setNewServiceName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="fd-btn"
                    disabled={!newServiceName.trim() || scenario.services.length >= 6}
                    onClick={addService}
                  >
                    Add service
                  </button>
                </div>
                {scenario.services.map((svc: DrillService) => (
                  <div className="fd-studio-svc-row" key={svc.name}>
                    <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
                      <strong>{svc.name}{svc.name === scenario.serviceName ? ' (primary)' : ''}</strong>
                      {svc.name !== scenario.serviceName && (
                        <button type="button" className="fd-btn fd-btn-link" onClick={() => removeService(svc.name)}>
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="fd-studio-deps">
                      <span className="fd-help" style={{ margin: 0 }}>Depends on:</span>
                      {scenario.services
                        .filter((other) => other.name !== svc.name)
                        .map((other) => (
                          <label key={other.name} className="fd-studio-check">
                            <input
                              type="checkbox"
                              checked={svc.dependsOn.includes(other.name)}
                              onChange={() => toggleDependency(svc.name, other.name)}
                            />
                            {other.name}
                          </label>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {pane === 'decisions' && (
            <div id="studio-panel-decisions" role="tabpanel" aria-labelledby="studio-tab-decisions" className="fd-studio-pane">
              <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
                <strong>Decision nodes ({nodeIds.length}/6)</strong>
                <button type="button" className="fd-btn" disabled={nodeIds.length >= 6} onClick={addNode}>
                  Add decision node
                </button>
              </div>
              {nodeIds.map((nodeId) => {
                const node = scenario.nodes[nodeId];
                return (
                  <div className="fd-studio-node" key={nodeId}>
                    <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
                      <strong>Node {nodeId}{nodeId === scenario.startNodeId ? ' (start)' : ''}</strong>
                      <div className="fd-actions">
                        <button
                          type="button"
                          className="fd-btn"
                          disabled={node.choices.length >= 4}
                          onClick={() => addChoice(nodeId)}
                        >
                          + Choice
                        </button>
                        {nodeId !== scenario.startNodeId && nodeIds.length > 2 && (
                          <button type="button" className="fd-btn fd-btn-link" onClick={() => removeNode(nodeId)}>
                            Remove node
                          </button>
                        )}
                      </div>
                    </div>
                    <label className="fd-studio-field">
                      <span>Prompt</span>
                      <input
                        className="fd-input"
                        maxLength={240}
                        value={node.prompt}
                        onChange={(e) => updateNode(nodeId, { prompt: e.target.value })}
                      />
                    </label>
                    {node.choices.map((choice, idx) => (
                      <div className="fd-studio-choice" key={choice.id}>
                        <div className="fd-fields">
                          <label className="fd-studio-field">
                            <span>Action label</span>
                            <input
                              className="fd-input"
                              maxLength={90}
                              value={choice.label}
                              onChange={(e) => updateChoice(nodeId, idx, { label: e.target.value })}
                            />
                          </label>
                          <label className="fd-studio-field">
                            <span>Outcome</span>
                            <select
                              className="fd-select"
                              value={choice.outcomeType}
                              onChange={(e) =>
                                updateChoice(nodeId, idx, { outcomeType: e.target.value as ChoiceType })
                              }
                            >
                              <option value="diagnostic">Diagnostic (1–5 min)</option>
                              <option value="cascade_trap">Cascade trap (10–20 min)</option>
                              <option value="root_fix">Root fix (1–5 min, resolves)</option>
                            </select>
                          </label>
                        </div>
                        <div className="fd-fields">
                          <label className="fd-studio-field">
                            <span>Time cost (min)</span>
                            <input
                              type="number"
                              className="fd-input"
                              min={choice.outcomeType === 'cascade_trap' ? 10 : 1}
                              max={choice.outcomeType === 'cascade_trap' ? 20 : 5}
                              value={choice.timeCostMinutes}
                              onChange={(e) =>
                                updateChoice(nodeId, idx, { timeCostMinutes: Number(e.target.value) || 1 })
                              }
                            />
                          </label>
                          {choice.outcomeType !== 'root_fix' && (
                            <label className="fd-studio-field">
                              <span>Next node</span>
                              <select
                                className="fd-select"
                                value={choice.nextNodeId ?? nodeId}
                                onChange={(e) => updateChoice(nodeId, idx, { nextNodeId: e.target.value })}
                              >
                                {nodeIds.map((id) => (
                                  <option key={id} value={id}>{id}</option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>
                        <label className="fd-studio-field">
                          <span>Outcome / clue message</span>
                          <input
                            className="fd-input"
                            maxLength={280}
                            value={choice.clueOrBlastMessage}
                            onChange={(e) =>
                              updateChoice(nodeId, idx, { clueOrBlastMessage: e.target.value })
                            }
                          />
                        </label>
                        <div className="fd-actions" style={{ justifyContent: 'space-between' }}>
                          {choice.outcomeType === 'diagnostic' && (
                            <label className="fd-studio-check">
                              <input
                                type="checkbox"
                                checked={Boolean(choice.consultsKnowledge)}
                                onChange={(e) =>
                                  updateChoice(nodeId, idx, { consultsKnowledge: e.target.checked })
                                }
                              />
                              Consults guidance / runbook
                            </label>
                          )}
                          {choice.outcomeType === 'cascade_trap' && (
                            <div className="fd-studio-deps">
                              <span className="fd-help" style={{ margin: 0 }}>Affected services:</span>
                              {scenario.services.map((svc) => (
                                <label key={svc.name} className="fd-studio-check">
                                  <input
                                    type="checkbox"
                                    checked={choice.affectedServices.includes(svc.name)}
                                    onChange={() => {
                                      const has = choice.affectedServices.includes(svc.name);
                                      const next = has
                                        ? choice.affectedServices.filter((s) => s !== svc.name)
                                        : [...choice.affectedServices, svc.name];
                                      updateChoice(nodeId, idx, { affectedServices: next });
                                    }}
                                  />
                                  {svc.name}
                                </label>
                              ))}
                            </div>
                          )}
                          {node.choices.length > 2 && (
                            <button
                              type="button"
                              className="fd-btn fd-btn-link"
                              onClick={() => removeChoice(nodeId, idx)}
                            >
                              Remove choice
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="fd-studio-preview" aria-label="Live scenario preview">
          <BlastMap
            primaryService={scenario.serviceName}
            services={scenario.services}
            serviceStatus={previewStatus}
          />
          <div className="fd-studio-valid">
            <strong>Live validation</strong>
            {validation.ok ? (
              <p className="fd-status-ok" role="status">
                ✓ Scenario is valid and ready to save as a draft ({nodeIds.length} nodes, {scenario.services.length} services).
              </p>
            ) : (
              <ul className="fd-checks fd-status-err" role="alert">
                {validation.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}
            {saveError && <p className="fd-status-err" role="alert">{saveError}</p>}
            <button
              type="button"
              className="fd-btn fd-btn-primary"
              disabled={!validation.ok || saving}
              onClick={() => void handleSaveDraft()}
            >
              {saving ? 'Saving draft…' : 'Save custom draft'}
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
