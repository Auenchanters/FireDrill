import { sampleSource } from './provenance';
import type {
  DrillAttempt,
  DrillScenario,
  Responder,
  ServiceReadiness,
} from './types';

export const SITE_INCIDENT_LIMIT = 500;
export const SERVICE_INCIDENT_LIMIT = 50;
export const READINESS_SCOPE = `Jira coverage uses up to ${SERVICE_INCIDENT_LIMIT} incidents per service from the ${SITE_INCIDENT_LIMIT} most recently resolved incidents you can view across this site. Older assignments may be missing.`;

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export function readiness(
  service: string,
  responders: { accountId: string; displayName: string; isDemo: boolean }[],
  attempts: DrillAttempt[],
  drills: DrillScenario[],
  now: Date,
): ServiceReadiness {
  // Callers type service names by hand (MCP, Settings), so letter case must not matter.
  const wanted = service.trim().toLowerCase();
  const published = drills.filter((d) => d.status === 'published' && d.serviceName.toLowerCase() === wanted);
  // A sample must never give a real responder credit, change the denominator or
  // replace the date of the team's last drill, even on a service with the same name.
  const samplesOnly = !published.some(d => !sampleSource(d)) && !responders.some(r => !r.isDemo);
  const publishedDrillIds = published.filter(d => sampleSource(d) === samplesOnly).map(d => d.drillId);
  const publishedSet = new Set(publishedDrillIds);

  const nowMs = now.getTime();
  const cutoffMs = nowMs - NINETY_DAYS_MS;

  const readyAccounts = new Set<string>();
  let lastDrillAt: string | null = null;
  let lastDrillMs = -Infinity;

  for (const attempt of attempts) {
    if (!publishedSet.has(attempt.drillId)) continue;
    const completedMs = Date.parse(attempt.completedAt);
    if (Number.isNaN(completedMs) || completedMs > nowMs) continue;

    if (completedMs > lastDrillMs) {
      lastDrillMs = completedMs;
      lastDrillAt = attempt.completedAt;
    }

    if (
      attempt.band === 'ready' &&
      completedMs >= cutoffMs &&
      completedMs <= nowMs
    ) {
      readyAccounts.add(attempt.accountId);
    }
  }

  const seen = new Set<string>();
  const mappedResponders: Responder[] = [];
  for (const r of responders) {
    if (r.isDemo !== samplesOnly || seen.has(r.accountId)) continue;
    seen.add(r.accountId);
    mappedResponders.push({
      accountId: r.accountId,
      displayName: r.displayName,
      drilled: readyAccounts.has(r.accountId),
      isDemo: r.isDemo,
    });
  }

  // Blame-free: sort strictly by displayName, never by score.
  mappedResponders.sort((a, b) => a.displayName.localeCompare(b.displayName));

  const drilledCount = mappedResponders.filter((r) => r.drilled).length;

  return {
    service,
    responders: mappedResponders,
    drilledCount,
    responderCount: mappedResponders.length,
    lastDrillAt,
    publishedDrillIds,
  };
}
