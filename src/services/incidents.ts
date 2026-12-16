import { draftWarning } from '../shared/draft';
import type { DrillScenario, IncidentMemory } from '../shared/types';
import { getAllSettings, listDrills, listIncidents as listDbIncidents } from './db';
import { getDemoRespondersForService } from './demo';
import { findRespondersViaGraph } from './graph';
import {
  extractTrapAndFix,
  searchResolvedIncidents,
  searchResolvedIssuesWithoutComponent,
  searchResolvedServiceIssues,
  UNKNOWN_SERVICE,
  type AuthMode,
} from './jira';

// Older saves copied proposed advice and a draft ID into incident memory. Resolve
// the link from published scenarios instead, including when a replacement is pending.
export function publishedDrillsBySource(drills: readonly DrillScenario[]): Map<string, DrillScenario> {
  const bySource = new Map<string, DrillScenario>();
  for (const drill of drills) {
    if (drill.status !== 'published') continue;
    const key = drill.sourceIncidentId.trim().toUpperCase();
    const previous = bySource.get(key);
    // nextDrillId assigns increasing numbers, including across the four-digit boundary.
    if (!previous || drill.drillId.localeCompare(previous.drillId, 'en', { numeric: true }) > 0) {
      bySource.set(key, drill);
    }
  }
  return bySource;
}

export function enrichVisibleIncident(
  current: IncidentMemory,
  saved: IncidentMemory | null | undefined,
  published: ReadonlyMap<string, DrillScenario>,
): IncidentMemory {
  const key = current.jiraIssueKey ?? current.id;
  const drill = published.get(key.toUpperCase());
  const { drillId: _cachedLink, ...source } = current;
  if (!drill || current.isDemo !== (drill.createdBy === 'demo')) return source;

  // Jira owns the current description and assignee. A saved snapshot can only
  // tell us to suppress a line that someone has since removed from Jira.
  const sameIssue = saved && !saved.isDemo && (saved.jiraIssueKey ?? saved.id) === key;
  const previous = !current.isDemo && sameIssue && saved.postmortem
    ? extractTrapAndFix(saved.postmortem)
    : undefined;
  const copiedTrap = drill.doNotRepeatWarning === previous?.trap ||
    (drill.createdBy === 'template' && previous?.trap && drill.doNotRepeatWarning === draftWarning(previous.trap));
  return {
    ...source,
    // Without a Jira component, the reviewed drill is the only record of the service.
    service: source.service === UNKNOWN_SERVICE ? drill.serviceName : source.service,
    trap: source.trap || (copiedTrap ? '' : drill.doNotRepeatWarning),
    verifiedFix: source.verifiedFix ||
      (drill.verifiedFixSummary === previous?.verifiedFix ? '' : drill.verifiedFixSummary),
    runbookRef: source.runbookRef ?? drill.runbookRef,
    drillId: drill.drillId,
  };
}

export async function listMergedIncidents(
  mode: AuthMode = 'asUser',
  publishedDrills?: readonly DrillScenario[],
  project?: string,
): Promise<IncidentMemory[]> {
  const settings = await getAllSettings();
  // The current search defines visibility for this caller, even when it returns
  // nothing after a permission change or a failed Jira request.
  const jiraIncidents = project
    ? await searchResolvedIncidents(settings, mode, project)
    : await searchResolvedIncidents(settings, mode);
  if (!jiraIncidents.length && !settings.demoMode) return [];

  const [snapshots, drills] = await Promise.all([
    listDbIncidents(),
    publishedDrills ?? listDrills({ status: 'published' }),
  ]);
  const published = publishedDrillsBySource(drills);
  const visible = new Map(jiraIncidents.map((incident) => [incident.id, incident]));
  const previous = new Map<string, IncidentMemory>();
  for (const saved of snapshots) {
    if (saved.isDemo) {
      if (settings.demoMode && mode === 'asUser' && !visible.has(saved.id)) visible.set(saved.id, saved);
    } else {
      const key = saved.jiraIssueKey ?? saved.id;
      if (visible.has(key)) previous.set(key, saved);
    }
  }

  return Array.from(visible.values(), (incident) =>
    enrichVisibleIncident(incident, previous.get(incident.id), published),
  ).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export async function getRespondersForService(
  service: string,
  opts?: { allowGraph?: boolean; cloudId?: string },
): Promise<{ accountId: string; displayName: string; isDemo: boolean }[]> {
  const settings = await getAllSettings();
  const byAccount = new Map<
    string,
    { accountId: string; displayName: string; isDemo: boolean }
  >();

  if (settings.demoMode) {
    for (const r of getDemoRespondersForService(service)) {
      byAccount.set(r.accountId, r);
    }
  }

  // One permission-filtered search supplies both the Graph inputs and REST fallback.
  // Cached real assignees may no longer be visible to this user or assigned to a resolved issue.
  const mode: AuthMode = opts?.allowGraph ? 'asUser' : 'asApp';
  const [withComponent, drills] = await Promise.all([
    searchResolvedServiceIssues(service, settings, mode),
    listDrills({ status: 'published' }),
  ]);

  // An issue without a component gets its service from its published drill, as in
  // enrichVisibleIncident. Search again only when such a drill could add someone.
  const found = new Set(withComponent.map((issue) => issue.key.toUpperCase()));
  const sources = new Set(
    Array.from(publishedDrillsBySource(drills).values())
      .filter((d) => d.createdBy !== 'demo' && d.serviceName.toLowerCase() === service.toLowerCase())
      .map((d) => d.sourceIncidentId.trim().toUpperCase())
      .filter((key) => !found.has(key)),
  );
  const withoutComponent = sources.size
    ? (await searchResolvedIssuesWithoutComponent(settings, mode)).filter((issue) =>
        sources.has(issue.key.toUpperCase()),
      )
    : [];
  const issues = [...withComponent, ...withoutComponent];
  const issueIds = issues
    .map((issue) => issue.id)
    .filter((id): id is string => typeof id === 'string' && /^\d+$/.test(id));
  const graphAssignees = opts?.allowGraph && opts.cloudId && issueIds.length
    ? await findRespondersViaGraph(opts.cloudId, issueIds)
    : [];
  const byIssue = new Map(graphAssignees.map((person) => [person.issueId, person]));

  // Fall back per issue, so a reassignment cannot count two people for one incident.
  for (const issue of issues) {
    const fromGraph = issue.id ? byIssue.get(issue.id) : undefined;
    const person = fromGraph ?? issue.fields?.assignee;
    if (person?.accountId && person.displayName && (fromGraph || !byAccount.has(person.accountId))) {
      byAccount.set(person.accountId, {
        accountId: person.accountId,
        displayName: person.displayName,
        isDemo: false,
      });
    }
  }

  return Array.from(byAccount.values());
}
