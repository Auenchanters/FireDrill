import type { DrillScenario } from '../shared/types';
import { getAllSettings, getDrill, listDrills } from './db';
import { getJiraIssue, isJiraAdmin, validIssueKey, visibleIssueKeys } from './jira';

export async function requireAdmin(): Promise<void> {
  if (!(await isJiraAdmin())) throw new Error('A Jira administrator is required for this action.');
}

// Drills can contain copied issue text. Treat an inaccessible, deleted or unverified
// source exactly like a missing drill, even for administrators.
export async function visibleDrills(filter?: Parameters<typeof listDrills>[0]): Promise<DrillScenario[]> {
  const [drills, settings] = await Promise.all([listDrills(filter), getAllSettings()]);
  const sources = drills.filter(d => d.createdBy !== 'demo').map(d => d.sourceIncidentId);
  const visible = sources.length ? await visibleIssueKeys(sources) : new Set<string>();
  return drills.filter(d => d.createdBy === 'demo'
    ? settings.demoMode
    : visible.has(d.sourceIncidentId.toUpperCase()));
}

export async function visibleDrill(id: unknown): Promise<DrillScenario | null> {
  if (typeof id !== 'string' || !/^DRILL-\d{3,10}$/.test(id)) return null;
  const drill = await getDrill(id);
  if (!drill) return null;
  if (drill.createdBy === 'demo') return (await getAllSettings()).demoMode ? drill : null;
  if (!validIssueKey(drill.sourceIncidentId)) return null;
  const issue = await getJiraIssue(drill.sourceIncidentId, 'asUser');
  return issue?.key?.toUpperCase() === drill.sourceIncidentId.toUpperCase() ? drill : null;
}
