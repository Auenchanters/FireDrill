// Pure diagnostics aggregation and CSV-injection-safe export helper (FX-019).
// Zero @forge/* or DOM imports. Zero raw PII or sensitive text.
import type { DrillScenario } from './types';

export interface TelemetryLike {
  eventId: string;
  kind: 'audit' | 'live_mode' | 'mcp' | 'feedback' | 'error';
  action: string;
  outcome: 'ok' | 'hit' | 'miss' | 'skipped' | 'denied' | 'error';
  actorHash?: string | null;
  targetRef?: string | null;
  reasonCode?: string | null;
  score?: number | null;
  durationMs?: number | null;
  metaJson?: string | null;
  createdAt: string;
}

export interface McpToolRadarRow {
  tool: string;
  calls: number;
  hits: number;
  misses: number;
  errors: number;
  hitRatePct: number;
  avgMs: number;
  p95Ms: number;
}

export interface BlindSpotRow {
  service: string;
  missCount: number;
  tools: string[];
}

export interface DiagnosticsBundle {
  mcpRadar: McpToolRadarRow[];
  totalMcpCalls: number;
  zeroHitCalls: number;
  blindSpots: BlindSpotRow[];
  liveModeTrace: TelemetryLike[];
  auditLog: TelemetryLike[];
  generatedAt: string;
}

function percentile95(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return Math.round(sorted[idx]);
}

export function buildDiagnosticsBundle(
  events: readonly TelemetryLike[],
  publishedDrills: readonly DrillScenario[],
  now: Date = new Date(),
): DiagnosticsBundle {
  const publishedServices = new Set(
    publishedDrills
      .filter((d) => d.status === 'published')
      .map((d) => d.serviceName.trim().toLowerCase()),
  );

  const mcpEvents = events.filter((e) => e.kind === 'mcp');
  const byTool = new Map<
    string,
    { calls: number; hits: number; misses: number; errors: number; durations: number[] }
  >();
  const blindMap = new Map<string, { missCount: number; tools: Set<string> }>();
  let zeroHitCalls = 0;

  for (const ev of mcpEvents) {
    const entry = byTool.get(ev.action) ?? { calls: 0, hits: 0, misses: 0, errors: 0, durations: [] };
    entry.calls += 1;
    if (ev.outcome === 'hit') entry.hits += 1;
    else if (ev.outcome === 'miss') {
      entry.misses += 1;
      zeroHitCalls += 1;
    } else if (ev.outcome === 'error') {
      entry.errors += 1;
    }
    if (typeof ev.durationMs === 'number' && Number.isFinite(ev.durationMs)) {
      entry.durations.push(ev.durationMs);
    }
    byTool.set(ev.action, entry);

    const svc = ev.targetRef?.trim().toLowerCase();
    if (ev.outcome === 'miss' && svc && svc !== 'unmatched' && !publishedServices.has(svc)) {
      const b = blindMap.get(svc) ?? { missCount: 0, tools: new Set<string>() };
      b.missCount += 1;
      b.tools.add(ev.action);
      blindMap.set(svc, b);
    }
  }

  const mcpRadar: McpToolRadarRow[] = Array.from(byTool.entries())
    .map(([tool, s]) => {
      const avgMs = s.durations.length
        ? Math.round(s.durations.reduce((a, b) => a + b, 0) / s.durations.length)
        : 0;
      const denom = s.hits + s.misses;
      return {
        tool,
        calls: s.calls,
        hits: s.hits,
        misses: s.misses,
        errors: s.errors,
        hitRatePct: denom > 0 ? Math.round((s.hits / denom) * 100) : 0,
        avgMs,
        p95Ms: percentile95(s.durations),
      };
    })
    .sort((a, b) => b.calls - a.calls || a.tool.localeCompare(b.tool));

  const blindSpots: BlindSpotRow[] = Array.from(blindMap.entries())
    .map(([service, info]) => ({
      service,
      missCount: info.missCount,
      tools: Array.from(info.tools).sort(),
    }))
    .sort((a, b) => b.missCount - a.missCount || a.service.localeCompare(b.service))
    .slice(0, 10);

  const liveModeTrace = events.filter((e) => e.kind === 'live_mode').slice(0, 50);
  const auditLog = events.filter((e) => e.kind === 'audit').slice(0, 50);

  return {
    mcpRadar,
    totalMcpCalls: mcpEvents.length,
    zeroHitCalls,
    blindSpots,
    liveModeTrace,
    auditLog,
    generatedAt: now.toISOString(),
  };
}

/** Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes RFC 4180 CSV cells. */
export function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function exportAuditCsv(rows: readonly TelemetryLike[]): string {
  const header = ['timestamp', 'actor_hash', 'action', 'target', 'outcome', 'reason'].map(safeCsvCell).join(',');
  const body = rows.map((r) =>
    [r.createdAt, r.actorHash ?? '', r.action, r.targetRef ?? '', r.outcome, r.reasonCode ?? '']
      .map(safeCsvCell)
      .join(','),
  );
  return [header, ...body].join('\n');
}
