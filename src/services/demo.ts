import type { DrillAttempt, DrillScenario, IncidentMemory } from '../shared/types';
import attemptsRaw from '../demo/attempts.json';
import drill101Raw from '../demo/drills/DRILL-101.json';
import drill102Raw from '../demo/drills/DRILL-102.json';
import drill103Raw from '../demo/drills/DRILL-103.json';
import incidentsRaw from '../demo/incidents.json';
import respondersRaw from '../demo/responders.json';
import {
  deleteDemoRows,
  insertAttempt,
  setSetting,
  upsertDrill,
  upsertIncident,
} from './db';

const DEMO_DRILLS: DrillScenario[] = [
  drill101Raw as DrillScenario,
  drill102Raw as DrillScenario,
  drill103Raw as DrillScenario,
];

const DEMO_INCIDENTS: IncidentMemory[] = incidentsRaw as IncidentMemory[];

interface DemoResponderEntry {
  accountId: string;
  displayName: string;
  services: string[];
}

const DEMO_RESPONDERS: DemoResponderEntry[] =
  respondersRaw as DemoResponderEntry[];

interface DemoAttemptSeed {
  attemptId: string;
  drillId: string;
  accountId: string;
  path: string[];
  simulatedMttrMinutes: number;
  score: number;
  band: DrillAttempt['band'];
  mistakesMade: string[];
  daysAgo: number;
}

const DEMO_ATTEMPT_SEEDS: DemoAttemptSeed[] = attemptsRaw as DemoAttemptSeed[];

export async function loadDemo(now: Date = new Date()): Promise<{
  drills: number;
  incidents: number;
}> {
  for (const drill of DEMO_DRILLS) {
    await upsertDrill(drill);
  }
  for (const incident of DEMO_INCIDENTS) {
    await upsertIncident(incident);
  }

  const nowMs = now.getTime();
  for (const seed of DEMO_ATTEMPT_SEEDS) {
    const completedAt = new Date(
      nowMs - seed.daysAgo * 24 * 60 * 60 * 1000,
    ).toISOString();
    await insertAttempt({
      attemptId: seed.attemptId,
      drillId: seed.drillId,
      accountId: seed.accountId,
      path: seed.path,
      simulatedMttrMinutes: seed.simulatedMttrMinutes,
      score: seed.score,
      band: seed.band,
      mistakesMade: seed.mistakesMade,
      completedAt,
    });
  }

  await setSetting('demoMode', 'true');
  return { drills: DEMO_DRILLS.length, incidents: DEMO_INCIDENTS.length };
}

export async function clearDemo(): Promise<{ ok: boolean }> {
  await deleteDemoRows();
  await setSetting('demoMode', 'false');
  return { ok: true };
}

export function getDemoRespondersForService(
  service: string,
): { accountId: string; displayName: string; isDemo: boolean }[] {
  const lower = service.toLowerCase();
  return DEMO_RESPONDERS.filter((r) =>
    r.services.some((s) => s.toLowerCase() === lower),
  ).map((r) => ({
    accountId: r.accountId,
    displayName: r.displayName,
    isDemo: true,
  }));
}

export function getAllDemoServices(): string[] {
  return Array.from(
    new Set([
      ...DEMO_DRILLS.map((d) => d.serviceName),
      ...DEMO_INCIDENTS.map((i) => i.service),
    ]),
  ).sort();
}
