// Privacy-safe structured JSON logger and Forge SQL telemetry writer.
// NEVER stores raw symptom strings, Jira descriptions, Confluence excerpts, secrets, or raw accountIds.
import { getAppContext } from '@forge/api';
import { redactObjectStrings, redactSecrets } from '../shared/sanitize';
import {
  insertTelemetryEvent,
  type TelemetryEvent,
  type TelemetryKind,
  type TelemetryOutcome,
} from './db';
import { installationKey } from './installation';

export interface LogEventInput {
  kind: TelemetryKind;
  action: string;
  outcome: TelemetryOutcome;
  accountId?: string;
  targetRef?: string;
  reasonCode?: string;
  score?: number;
  durationMs?: number;
  meta?: Record<string, string | number | boolean | null>;
}

const ACTOR_HASH_CACHE_MAX = 500;
const actorHashCache = new Map<string, string>();

/** Returns a 12-char installation-salted SHA-256 hash of accountId (never correlatable across sites). */
export async function hashActor(accountId?: string): Promise<string | null> {
  const trimmed = accountId?.trim();
  if (!trimmed) return null;
  const payload = `${installationKey()}:${trimmed}`;
  const cached = actorHashCache.get(payload);
  if (cached !== undefined) return cached;
  const bytes = new TextEncoder().encode(payload);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (let i = 0; i < 6; i += 1) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  if (actorHashCache.size >= ACTOR_HASH_CACHE_MAX) {
    actorHashCache.clear();
  }
  actorHashCache.set(payload, hex);
  return hex;
}

function safeInvocationId(): string | undefined {
  try {
    return getAppContext()?.invocationId;
  } catch {
    return undefined;
  }
}

function sanitizeTarget(raw?: string): string | null {
  if (!raw) return null;
  const clean = redactSecrets(raw).text.replace(/[\r\n\t]+/g, ' ').trim();
  return clean ? clean.slice(0, 64) : null;
}

function sanitizeMeta(meta?: Record<string, string | number | boolean | null>): string | null {
  if (!meta) return null;
  const clean = redactObjectStrings(meta).value;
  const serialized = JSON.stringify(clean);
  return serialized.length <= 1024 ? serialized : null;
}

/**
 * Emits a structured JSON log line and persists a non-PII telemetry event to Forge SQL.
 * Never throws: telemetry failures must never break user actions, Live Mode, or MCP tools.
 */
export async function logEvent(input: LogEventInput): Promise<void> {
  try {
    const actorHash = await hashActor(input.accountId);
    const event: TelemetryEvent = {
      eventId: crypto.randomUUID(),
      kind: input.kind,
      action: input.action.slice(0, 64),
      outcome: input.outcome,
      actorHash,
      targetRef: sanitizeTarget(input.targetRef),
      reasonCode: input.reasonCode ? input.reasonCode.slice(0, 64) : null,
      score: typeof input.score === 'number' && Number.isFinite(input.score) ? Math.round(input.score) : null,
      durationMs:
        typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
          ? Math.max(0, Math.round(input.durationMs))
          : null,
      metaJson: sanitizeMeta(input.meta),
      createdAt: new Date().toISOString(),
    };

    const invocationId = safeInvocationId();
    console.log(
      JSON.stringify({
        source: 'firedrill',
        ...(invocationId ? { invocationId } : {}),
        kind: event.kind,
        action: event.action,
        outcome: event.outcome,
        ...(event.actorHash ? { actorHash: event.actorHash } : {}),
        ...(event.targetRef ? { targetRef: event.targetRef } : {}),
        ...(event.reasonCode ? { reasonCode: event.reasonCode } : {}),
        ...(event.score !== null ? { score: event.score } : {}),
        ...(event.durationMs !== null ? { durationMs: event.durationMs } : {}),
      }),
    );

    if (typeof insertTelemetryEvent === 'function') {
      await insertTelemetryEvent(event);
    }
  } catch {
    // Telemetry is best-effort and must never interfere with core operations.
  }
}
