/// <reference types="vite/client" />
import type { AnalyticsBundle } from '@shared/analytics';
import type { DiagnosticsBundle } from '@shared/diagnostics';
import type {
  Debrief,
  DrillScenario,
  PlayState,
  ServiceReadiness,
} from '@shared/types';
import type {
  ContextInfo,
  DraftOutcome,
  FeedbackReason,
  FeedbackSummary,
  FeedbackTargetKind,
  FireDrillSettings,
  IncidentIssueOption,
  IssueMatchResponse,
  IssuePanelDataResponse,
  LoadDemoCounts,
  ProjectBootstrapResponse,
  SimulateMatchResponse,
} from './types';

export function isRunningInForge(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * `@forge/bridge` throws `BridgeAPIError` the moment it is evaluated outside a Forge iframe, so a
 * top-level import takes the whole app down in local preview (`npm --prefix static/main-ui run dev`)
 * before `localPreview.ts` is ever consulted. Load it on demand instead, and only on the Forge path.
 */
let bridgePromise: Promise<typeof import('@forge/bridge')> | null = null;

function bridge(): Promise<typeof import('@forge/bridge')> {
  if (!bridgePromise) bridgePromise = import('@forge/bridge').catch(err => {
    bridgePromise = null;
    throw err;
  });
  return bridgePromise;
}

const RETRYABLE_BOOTSTRAP_RESOLVERS = new Set([
  'getContextInfo',
  'getProjectBootstrap',
  'getIssuePanelData',
  'getSettings',
  'listDrills',
  'getReadiness',
  'getIssueMatch',
]);

function isColdStartTimeout(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /timed out|timeout|25\.00 seconds/i.test(msg);
}

async function callResolver<T>(
  functionKey: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  if ((import.meta.env.DEV || import.meta.env.MODE === 'preview') && !isRunningInForge()) {
    // Compile demo fixtures only in local development and the standalone preview.
    const { localInvoke } = await import('./localPreview');
    return localInvoke<T>(functionKey, payload);
  }
  const { invoke } = await bridge();
  // @forge/bridge 6+ types the result as `T | { body: T; metadata }`. The wrapped shape only comes
  // back when a metadata argument is passed, and FireDrill never passes one, so the body is `T`.
  try {
    return (await invoke<T>(functionKey, payload)) as T;
  } catch (err) {
    // First invocation on a fresh or freshly upgraded site may exceed the 25s Forge timeout
    // while Forge SQL finishes DDL migrations; one silent retry picks up remaining migrations.
    if (RETRYABLE_BOOTSTRAP_RESOLVERS.has(functionKey) && isColdStartTimeout(err)) {
      return (await invoke<T>(functionKey, payload)) as T;
    }
    throw err;
  }
}

export async function enableJiraTheme(): Promise<void> {
  if (!isRunningInForge()) return;
  try {
    const { view } = await bridge();
    await view.theme.enable();
  } catch {
    // Non-fatal: CSS fallbacks still render cleanly
  }
}

// ===== The 14 frozen resolvers from docs/BLUEPRINT.md section 14, plus draftDrillFromIncident =====

/**
 * Resolves moduleKey / projectKey / issueKey directly from the local Forge iframe bridge
 * (~2 ms, zero Lambda FaaS call, zero SQL round-trip), falling back to getContextInfo only
 * when outside Forge (local preview) or if the bridge context omits moduleKey.
 */
export async function getFastContextInfo(): Promise<ContextInfo> {
  if (isRunningInForge()) {
    try {
      const { view } = await bridge();
      const raw = (await view.getContext()) as {
        moduleKey?: string;
        extension?: { issue?: { key?: string }; project?: { key?: string } };
      };
      if (typeof raw?.moduleKey === 'string' && raw.moduleKey.length > 0) {
        return {
          moduleKey: raw.moduleKey,
          issueKey: raw.extension?.issue?.key,
          projectKey: raw.extension?.project?.key,
          isJudgeEdition: true,
          demoMode: false,
        };
      }
    } catch {
      // Fall through to backend getContextInfo if bridge view.getContext is unavailable.
    }
  }
  return getContextInfo();
}

export function getContextInfo(): Promise<ContextInfo> {
  return callResolver<ContextInfo>('getContextInfo');
}

export function getProjectBootstrap(): Promise<ProjectBootstrapResponse> {
  return callResolver<ProjectBootstrapResponse>('getProjectBootstrap');
}

export function getIssuePanelData(payload: {
  issueKey: string;
}): Promise<IssuePanelDataResponse> {
  return callResolver<IssuePanelDataResponse>('getIssuePanelData', payload);
}

export function listDrills(
  payload?: { status?: DrillScenario['status'] },
): Promise<DrillScenario[]> {
  return callResolver<DrillScenario[]>('listDrills', payload);
}

export function getDrill(payload: { drillId: string }): Promise<DrillScenario> {
  return callResolver<DrillScenario>('getDrill', payload);
}

export function startAttempt(payload: { drillId: string }): Promise<PlayState> {
  return callResolver<PlayState>('startAttempt', payload);
}

export function choose(payload: {
  drillId: string;
  state: PlayState;
  choiceId: string;
}): Promise<PlayState> {
  return callResolver<PlayState>('choose', payload);
}

export function finishAttempt(payload: {
  preview: boolean;
  drillId: string;
  state: PlayState;
  attemptKey?: string;
}): Promise<Debrief> {
  return callResolver<Debrief>('finishAttempt', payload);
}

export function draftDrillFromIncident(payload: {
  issueKey: string;
}): Promise<DraftOutcome> {
  return callResolver<DraftOutcome>('draftDrillFromIncident', payload);
}

export function saveCustomDrill(payload: {
  scenario: Record<string, unknown>;
  replaceSourceId?: string;
}): Promise<DraftOutcome> {
  return callResolver<DraftOutcome>('saveCustomDrill', payload);
}

export function publishDrill(payload: {
  drillId: string;
}): Promise<{ ok: boolean; errors?: string[] }> {
  return callResolver<{ ok: boolean; errors?: string[] }>('publishDrill', payload);
}

export function retireDrill(drillId: string): Promise<{ ok: boolean }> {
  return callResolver('retireDrill', { drillId });
}

export type SourceTarget = { kind: 'issue'; issueKey: string } |
  { kind: 'postmortem' | 'runbook'; drillId: string };

export async function openSource(target: SourceTarget): Promise<boolean> {
  const destination = await callResolver<{ kind: 'issue' | 'page'; id: string } | null>('resolveSource', target);
  if (!destination || !isRunningInForge()) return false;
  const { router } = await bridge();
  if (destination.kind === 'issue' && /^[A-Z][A-Z0-9_]*-\d+$/i.test(destination.id)) {
    await router.open({ target: 'issue', issueKey: destination.id });
  } else if (destination.kind === 'page' && /^\d+$/.test(destination.id)) {
    await router.open('/wiki/pages/viewpage.action?pageId=' + destination.id);
  } else return false;
  return true;
}

export function getReadiness(
  payload?: { service?: string },
): Promise<ServiceReadiness[]> {
  return callResolver<ServiceReadiness[]>('getReadiness', payload);
}

export function getAnalytics(): Promise<AnalyticsBundle> {
  return callResolver<AnalyticsBundle>('getAnalytics');
}

export function getDiagnostics(): Promise<DiagnosticsBundle> {
  return callResolver<DiagnosticsBundle>('getDiagnostics');
}

export function submitFeedback(payload: {
  targetKind: FeedbackTargetKind;
  targetId: string;
  vote: 1 | -1;
  reason: FeedbackReason;
  confidence?: number;
}): Promise<{ ok: boolean; summary: FeedbackSummary | null }> {
  return callResolver('submitFeedback', payload);
}

export function getFeedbackSummary(
  payload?: { targetKind?: FeedbackTargetKind },
): Promise<FeedbackSummary[]> {
  return callResolver<FeedbackSummary[]>('getFeedbackSummary', payload);
}

export function getIssueMatch(payload: {
  issueKey: string;
}): Promise<IssueMatchResponse> {
  return callResolver<IssueMatchResponse>('getIssueMatch', payload);
}

export function simulateMatch(payload: {
  symptom: string;
  service?: string;
  includeSamples?: boolean;
  limit?: number;
}): Promise<SimulateMatchResponse> {
  return callResolver<SimulateMatchResponse>('simulateMatch', payload);
}

export function loadDemoDrills(): Promise<LoadDemoCounts> {
  return callResolver<LoadDemoCounts>('loadDemoDrills');
}

export function clearDemo(): Promise<{ ok: boolean }> {
  return callResolver<{ ok: boolean }>('clearDemo');
}

export function getSettings(): Promise<FireDrillSettings> {
  return callResolver<FireDrillSettings>('getSettings');
}

export function saveSettings(
  payload: Partial<FireDrillSettings>,
): Promise<{ ok: boolean }> {
  return callResolver<{ ok: boolean }>('saveSettings', payload);
}

export function listIncidentIssues(): Promise<IncidentIssueOption[]> {
  return callResolver<IncidentIssueOption[]>('listIncidentIssues');
}
