import type {
  Debrief,
  DrillScenario,
  PlayState,
  ServiceReadiness,
} from '@shared/types';
import { localInvoke } from './localPreview';
import type {
  ContextInfo,
  FireDrillSettings,
  IncidentIssueOption,
  IssueMatchResponse,
  LoadDemoCounts,
} from './types';

function isRunningInForge(): boolean {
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
  if (!bridgePromise) bridgePromise = import('@forge/bridge');
  return bridgePromise;
}

async function callResolver<T>(
  functionKey: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  if (!isRunningInForge()) {
    return localInvoke<T>(functionKey, payload);
  }
  const { invoke } = await bridge();
  return invoke<T>(functionKey, payload);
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

export async function openRovoCoach(prompt: string): Promise<{ opened: boolean; message?: string }> {
  if (!isRunningInForge()) {
    return {
      opened: false,
      message: `Local preview: copy this prompt into Rovo Chat ("FireDrill Incident Coach"):\n${prompt}`,
    };
  }
  try {
    const { rovo } = await bridge();
    const enabled = await rovo.isEnabled();
    if (!enabled) {
      return {
        opened: false,
        message: 'Rovo is not enabled on this Jira site. Ask a site admin to turn on Rovo.',
      };
    }
    await rovo.open({
      type: 'forge',
      agentKey: 'firedrill-coach-agent',
      agentName: 'FireDrill Incident Coach',
      prompt,
    });
    return { opened: true };
  } catch (err) {
    return {
      opened: false,
      message:
        err instanceof Error
          ? err.message
          : 'Could not open Rovo chat from this screen.',
    };
  }
}

// ===== All 14 frozen resolvers from docs/BLUEPRINT.md section 14 =====

export function getContextInfo(): Promise<ContextInfo> {
  return callResolver<ContextInfo>('getContextInfo');
}

export function listDrills(
  payload?: { status?: 'draft' | 'published' },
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
  drillId: string;
  state: PlayState;
}): Promise<Debrief> {
  return callResolver<Debrief>('finishAttempt', payload);
}

export function publishDrill(payload: {
  drillId: string;
}): Promise<{ ok: boolean }> {
  return callResolver<{ ok: boolean }>('publishDrill', payload);
}

export function getReadiness(
  payload?: { service?: string },
): Promise<ServiceReadiness[]> {
  return callResolver<ServiceReadiness[]>('getReadiness', payload);
}

export function getIssueMatch(payload: {
  issueKey: string;
}): Promise<IssueMatchResponse> {
  return callResolver<IssueMatchResponse>('getIssueMatch', payload);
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
