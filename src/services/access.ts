import { sampleSource } from '../shared/provenance';
export { sampleSource } from '../shared/provenance';
import { visiblePageIds } from './confluence';
import type { DrillScenario } from '../shared/types';
import { getAllSettings, getDrill, listDrills } from './db';
import { getJiraIssue, isJiraAdmin, validIssueKey, visibleIssueKeys } from './jira';

export async function requireAdmin(): Promise<void> {
  if (!(await isJiraAdmin())) throw new Error('A Jira administrator is required for this action.');
}

// Server-set provenance in stored JSON. Older scenarios lack this information.
interface StoredDrill extends DrillScenario {
  sampleSource?: boolean;
  sourcePageId?: string;
}

export async function readablePages(drills: readonly StoredDrill[], asUser = true): Promise<DrillScenario[]> {
  const ids = [...new Set(drills.flatMap(d => d.sourcePageId ? [d.sourcePageId] : []))];
  const readable = asUser && ids.length ? await visiblePageIds(ids) : new Set<string>();
  return drills.filter(d => !d.sourcePageId || readable.has(d.sourcePageId));
}

// Drills can contain copied issue text. Treat an inaccessible, deleted or unverified
// source exactly like a missing drill, even for administrators.
export async function visibleDrills(filter?: Parameters<typeof listDrills>[0]): Promise<DrillScenario[]> {
  const [drills, settings] = await Promise.all([listDrills(filter), getAllSettings()]);
  return filterVisibleDrills(drills, settings.demoMode);
}

export async function filterVisibleDrills(drills: DrillScenario[], demoMode: boolean): Promise<DrillScenario[]> {
  const candidates = drills.filter(d => !sampleSource(d) || d.createdBy !== 'demo' || demoMode);
  const sources = candidates.filter(d => !sampleSource(d)).map(d => d.sourceIncidentId);
  const pageIds = [...new Set(candidates.flatMap(d => d.sourcePageId ? [d.sourcePageId] : []))];
  const [visible, readable] = await Promise.all([
    sources.length ? visibleIssueKeys(sources) : Promise.resolve(new Set<string>()),
    pageIds.length ? visiblePageIds(pageIds) : Promise.resolve(new Set<string>()),
  ]);
  return candidates.filter(d =>
    (sampleSource(d) || visible.has(d.sourceIncidentId.toUpperCase())) &&
    (!d.sourcePageId || readable.has(d.sourcePageId)),
  );
}

export async function visibleDrill(id: unknown): Promise<DrillScenario | null> {
  if (typeof id !== 'string' || !/^DRILL-\d{3,10}$/.test(id)) return null;
  const drill = await getDrill(id);
  if (!drill || drill.status === 'retired') return null;
  if (drill.createdBy === 'demo') return (await getAllSettings()).demoMode ? drill : null;
  if (sampleSource(drill)) return drill;
  if (!validIssueKey(drill.sourceIncidentId)) return null;
  const [readable, issue] = await Promise.all([
    readablePages([drill]),
    getJiraIssue(drill.sourceIncidentId, 'asUser', 'key'),
  ]);
  if (!readable.length) return null;
  return issue?.key?.toUpperCase() === drill.sourceIncidentId.toUpperCase() ? drill : null;
}
