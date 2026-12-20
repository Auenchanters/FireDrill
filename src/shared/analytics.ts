// Blame-free aggregate reliability analytics.
// Never includes accountId, displayName, or per-person scores in any returned structure.
import { sampleSource } from './provenance';
import { READINESS_SCOPE } from './readiness';
import type {
  DrillAttempt,
  DrillScenario,
  IncidentMemory,
  ServiceReadiness,
} from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const LEGACY_CUTOFF_MS = Date.parse('2026-12-16T00:00:00Z');

export interface CoverageDecayRow {
  service: string;
  isSample: boolean;
  responderCount: number;
  buckets: { d30: number; d60: number; d90: number; stale: number };
  freshPct: number;
}

export type RiskQuadrantLabel = 'drill_now' | 'watch' | 'ready' | 'low_volume';

export interface RiskQuadrantPoint {
  service: string;
  isSample: boolean;
  incidentCount: number;
  readinessPct: number | null;
  publishedDrillCount: number;
  quadrant: RiskQuadrantLabel;
}

export interface DependencyFragilityRow {
  dependency: string;
  drillPresenceCount: number;
  trapBlastCount: number;
  observedDownHits: number;
  fragilityScore: number;
}

export interface TrapHotspotRow {
  drillId: string;
  serviceName: string;
  trapLabel: string;
  hitCount: number;
  attemptCount: number;
  hitRatePct: number;
  isFootgun: boolean;
}

export interface DrillFreshnessRow {
  drillId: string;
  serviceName: string;
  ageDays: number;
  stale: boolean;
  isSample: boolean;
  isLegacyNoPageId: boolean;
}

export interface AnalyticsBundle {
  decayMatrix: CoverageDecayRow[];
  riskQuadrant: RiskQuadrantPoint[];
  dependencyFragility: DependencyFragilityRow[];
  trapHotspots: TrapHotspotRow[];
  drillFreshness: DrillFreshnessRow[];
  sampleOnly: boolean;
  scopeNote: string;
}

export function buildCoverageDecayMatrix(
  readinessRows: readonly ServiceReadiness[],
  attempts: readonly DrillAttempt[],
  drills: readonly DrillScenario[],
  now: Date = new Date(),
): CoverageDecayRow[] {
  const nowMs = now.getTime();
  const sampleDrills = new Set(drills.filter(sampleSource).map((d) => d.drillId));

  return readinessRows.map((row) => {
    const publishedSet = new Set(row.publishedDrillIds);
    const isSample =
      row.responders.some((r) => r.isDemo) ||
      row.publishedDrillIds.some((id) => sampleDrills.has(id));

    const latestReadyByAccount = new Map<string, number>();
    for (const attempt of attempts) {
      if (!publishedSet.has(attempt.drillId)) continue;
      if (attempt.band !== 'ready') continue;
      const ms = Date.parse(attempt.completedAt);
      if (Number.isNaN(ms) || ms > nowMs) continue;
      const prev = latestReadyByAccount.get(attempt.accountId);
      if (prev === undefined || ms > prev) latestReadyByAccount.set(attempt.accountId, ms);
    }

    const buckets = { d30: 0, d60: 0, d90: 0, stale: 0 };
    for (const resp of row.responders) {
      const latestMs = latestReadyByAccount.get(resp.accountId);
      if (latestMs === undefined) {
        buckets.stale += 1;
        continue;
      }
      const ageDays = (nowMs - latestMs) / DAY_MS;
      if (ageDays < 30) buckets.d30 += 1;
      else if (ageDays < 60) buckets.d60 += 1;
      else if (ageDays <= 90) buckets.d90 += 1;
      else buckets.stale += 1;
    }

    const fresh = buckets.d30 + buckets.d60 + buckets.d90;
    const freshPct = row.responderCount > 0 ? Math.round((fresh / row.responderCount) * 100) : 0;
    return {
      service: row.service,
      isSample,
      responderCount: row.responderCount,
      buckets,
      freshPct,
    };
  });
}

export function buildRiskQuadrant(
  readinessRows: readonly ServiceReadiness[],
  incidents: readonly IncidentMemory[],
  drills: readonly DrillScenario[],
): RiskQuadrantPoint[] {
  if (readinessRows.length === 0) return [];
  const sampleDrills = new Set(drills.filter(sampleSource).map((d) => d.drillId));
  const hasRealIncidents = incidents.some((i) => !i.isDemo);

  const prelim = readinessRows.map((row) => {
    const isSample =
      row.responders.some((r) => r.isDemo) ||
      row.publishedDrillIds.some((id) => sampleDrills.has(id));
    const lower = row.service.toLowerCase();
    const relevantIncidents = incidents.filter(
      (i) => i.service.toLowerCase() === lower && (hasRealIncidents ? !i.isDemo : i.isDemo === isSample),
    );
    const readinessPct =
      row.responderCount > 0 ? Math.round((row.drilledCount / row.responderCount) * 100) : null;
    return {
      service: row.service,
      isSample,
      incidentCount: relevantIncidents.length,
      readinessPct,
      publishedDrillCount: row.publishedDrillIds.length,
    };
  });

  const sortedCounts = prelim.map((p) => p.incidentCount).sort((a, b) => a - b);
  const mid = Math.floor(sortedCounts.length / 2);
  const medianIncidents =
    sortedCounts.length % 2 === 1
      ? sortedCounts[mid]
      : (sortedCounts[mid - 1] + sortedCounts[mid]) / 2;

  return prelim.map((item) => {
    let quadrant: RiskQuadrantLabel = 'low_volume';
    const highVolume = item.incidentCount >= medianIncidents;
    if (highVolume && (item.readinessPct === null || item.readinessPct < 60 || item.publishedDrillCount === 0)) {
      quadrant = 'drill_now';
    } else if (
      (highVolume && item.readinessPct !== null && item.readinessPct >= 60 && item.readinessPct < 85) ||
      (!highVolume && item.readinessPct !== null && item.readinessPct < 60)
    ) {
      quadrant = 'watch';
    } else if (item.readinessPct !== null && item.readinessPct >= 85) {
      quadrant = 'ready';
    }
    return { ...item, quadrant };
  });
}

export function buildFragilityAndTrapHeatmap(
  drills: readonly DrillScenario[],
  attempts: readonly DrillAttempt[],
  now: Date = new Date(),
): {
  dependencyFragility: DependencyFragilityRow[];
  trapHotspots: TrapHotspotRow[];
  drillFreshness: DrillFreshnessRow[];
} {
  const published = drills.filter((d) => d.status === 'published');
  const nowMs = now.getTime();

  const depStats = new Map<
    string,
    { dependency: string; drillPresenceCount: number; trapBlastCount: number; observedDownHits: number }
  >();
  const ensureDep = (name: string) => {
    const key = name.toLowerCase();
    let entry = depStats.get(key);
    if (!entry) {
      entry = { dependency: name, drillPresenceCount: 0, trapBlastCount: 0, observedDownHits: 0 };
      depStats.set(key, entry);
    }
    return entry;
  };

  const attemptsByDrill = new Map<string, DrillAttempt[]>();
  for (const att of attempts) {
    const list = attemptsByDrill.get(att.drillId) ?? [];
    list.push(att);
    attemptsByDrill.set(att.drillId, list);
  }

  const trapHotspots: TrapHotspotRow[] = [];
  const drillFreshness: DrillFreshnessRow[] = [];

  for (const drill of published) {
    for (const svc of drill.services) {
      ensureDep(svc.name).drillPresenceCount += 1;
    }

    const drillAttempts = attemptsByDrill.get(drill.drillId) ?? [];
    const trapChoices = Object.values(drill.nodes)
      .flatMap((n) => n.choices)
      .filter((c) => c.outcomeType === 'cascade_trap');

    const hitsByLabel = new Map<string, number>();
    for (const trap of trapChoices) {
      for (const affected of trap.affectedServices) {
        ensureDep(affected).trapBlastCount += 1;
      }
      let hitCount = 0;
      for (const att of drillAttempts) {
        const occurrences = att.path.filter((id) => id === trap.id).length;
        if (occurrences > 0) {
          hitCount += 1;
          for (const affected of trap.affectedServices) {
            ensureDep(affected).observedDownHits += occurrences;
          }
        }
      }
      if (hitCount > 0) {
        hitsByLabel.set(trap.label, (hitsByLabel.get(trap.label) ?? 0) + hitCount);
      }
    }

    for (const [trapLabel, hitCount] of hitsByLabel) {
      const attemptCount = drillAttempts.length;
      const hitRatePct = attemptCount > 0 ? Math.min(100, Math.round((hitCount / attemptCount) * 100)) : 0;
      trapHotspots.push({
        drillId: drill.drillId,
        serviceName: drill.serviceName,
        trapLabel,
        hitCount,
        attemptCount,
        hitRatePct,
        isFootgun: attemptCount > 0 && hitRatePct > 50,
      });
    }

    const createdMs = Date.parse(drill.createdAt);
    const ageDays = Number.isNaN(createdMs) ? 0 : Math.max(0, Math.floor((nowMs - createdMs) / DAY_MS));
    const isSample = sampleSource(drill);
    const isLegacyNoPageId =
      !isSample && !drill.sourcePageId && (drill.createdBy === 'rovo' || (!Number.isNaN(createdMs) && createdMs < LEGACY_CUTOFF_MS));
    drillFreshness.push({
      drillId: drill.drillId,
      serviceName: drill.serviceName,
      ageDays,
      stale: ageDays > 180,
      isSample,
      isLegacyNoPageId,
    });
  }

  const rawDeps = Array.from(depStats.values());
  const maxRaw = Math.max(
    1,
    ...rawDeps.map((d) => d.trapBlastCount * 2 + d.observedDownHits * 3 + d.drillPresenceCount),
  );
  const dependencyFragility: DependencyFragilityRow[] = rawDeps
    .map((d) => ({
      ...d,
      fragilityScore: Math.round(
        ((d.trapBlastCount * 2 + d.observedDownHits * 3 + d.drillPresenceCount) / maxRaw) * 100,
      ),
    }))
    .sort((a, b) => b.fragilityScore - a.fragilityScore || a.dependency.localeCompare(b.dependency));

  trapHotspots.sort((a, b) => b.hitRatePct - a.hitRatePct || b.hitCount - a.hitCount || a.drillId.localeCompare(b.drillId));
  drillFreshness.sort((a, b) => b.ageDays - a.ageDays || a.drillId.localeCompare(b.drillId));

  return { dependencyFragility, trapHotspots, drillFreshness };
}

export function buildAnalyticsBundle(
  readinessRows: readonly ServiceReadiness[],
  attempts: readonly DrillAttempt[],
  drills: readonly DrillScenario[],
  incidents: readonly IncidentMemory[],
  now: Date = new Date(),
): AnalyticsBundle {
  const decayMatrix = buildCoverageDecayMatrix(readinessRows, attempts, drills, now);
  const riskQuadrant = buildRiskQuadrant(readinessRows, incidents, drills);
  const { dependencyFragility, trapHotspots, drillFreshness } = buildFragilityAndTrapHeatmap(drills, attempts, now);
  const sampleOnly =
    drills.length > 0 && drills.every((d) => sampleSource(d)) &&
    readinessRows.every((r) => r.responders.every((p) => p.isDemo));
  return {
    decayMatrix,
    riskQuadrant,
    dependencyFragility,
    trapHotspots,
    drillFreshness,
    sampleOnly,
    scopeNote: READINESS_SCOPE,
  };
}
