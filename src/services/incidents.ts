import { readablePages, sampleSource } from './access';
import { SERVICE_INCIDENT_LIMIT } from '../shared/readiness';
import { draftWarning } from '../shared/draft';
import type { DrillScenario, IncidentMemory } from '../shared/types';
import { type SettingsMap, getAllSettings, listDrills, listIncidents as listDbIncidents } from './db';
import { getDemoRespondersForService } from './demo';
import { findRespondersViaGraph } from './graph';
import {
  extractTrapAndFix,
  searchResolvedIncidents,
  searchReadinessIssues,
  type JiraIssueLike,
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
  if (!drill || current.isDemo !== sampleSource(drill)) return source;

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
  withdrawnSources: readonly string[] = [],
): Promise<IncidentMemory[]> {
  const settings = await getAllSettings();
  // Overlap SQL snapshot/drill reads with the Jira search so SQL latency sits off the critical path.
  const searchPromise = project
    ? searchResolvedIncidents(settings, mode, project)
    : searchResolvedIncidents(settings, mode);
  const snapshotsPromise = listDbIncidents();
  const drillsPromise = publishedDrills
    ? Promise.resolve(publishedDrills)
    : listDrills({ status: 'published', includeRetired: true });

  const jiraIncidents = await searchPromise;
  if (!jiraIncidents.length && !settings.demoMode) {
    // Suppress unhandled rejections if unused parallel reads fail on an empty site.
    void snapshotsPromise.catch(() => {});
    void drillsPromise.catch(() => {});
    return [];
  }

  const [snapshots, drills] = await Promise.all([snapshotsPromise, drillsPromise]);
  const published = publishedDrillsBySource(publishedDrills
    ? drills
    : await readablePages(drills, mode === 'asUser'));
  // A retired real source must not reappear through the raw Jira description.
  // A reviewed newer publication restores eligibility for the same source.
  const withdrawn = new Set(withdrawnSources);
  for (const d of drills) {
    if (d.status === 'retired' && !sampleSource(d)) withdrawn.add(d.sourceIncidentId.toUpperCase());
  }
  for (const d of published.values()) if (!sampleSource(d)) withdrawn.delete(d.sourceIncidentId.toUpperCase());
  const visible = new Map(jiraIncidents.filter(i => !withdrawn.has((i.jiraIssueKey ?? i.id).toUpperCase())).map((incident) => [incident.id, incident]));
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
    Array.from(publishedDrillsBySource(await readablePages(drills, mode === 'asUser')).values())
      .filter((d) => !sampleSource(d) && d.serviceName.toLowerCase() === service.toLowerCase())
      .map((d) => d.sourceIncidentId.trim().toUpperCase())
      .filter((key) => !found.has(key)),
  );
  const withoutComponent = sources.size
    ? (await searchResolvedIssuesWithoutComponent(settings, mode)).filter((issue) =>
        sources.has(issue.key.toUpperCase()),
      )
    : [];
  const issues = [...withComponent, ...withoutComponent];
  const byIssue = await graphPeople(issues, opts?.allowGraph ? opts.cloudId : undefined);
  return collectPeople(service, settings, issues, byIssue);
}

async function graphPeople(issues: JiraIssueLike[], cloudId?: string) {
  const ids = issues.map(i => i.id).filter((id): id is string => !!id && /^\d+$/.test(id));
  const people = cloudId && ids.length ? await findRespondersViaGraph(cloudId, ids) : [];
  return new Map(people.map(person => [person.issueId, person]));
}

function collectPeople(service: string, settings: SettingsMap, issues: JiraIssueLike[],
  byIssue: Awaited<ReturnType<typeof graphPeople>>) {
  const byAccount = new Map<
    string,
    { accountId: string; displayName: string; isDemo: boolean }
  >();

  if (settings.demoMode) {
    for (const r of getDemoRespondersForService(service)) {
      byAccount.set(r.accountId, r);
    }
  }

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

export async function readinessResponders(services: string[], settings: SettingsMap,
  drills: DrillScenario[], cloudId?: string) {
  const groups = new Map(services.map(s => [s.toLowerCase(), [] as JiraIssueLike[]]));
  const sources = publishedDrillsBySource(drills.filter(d => !sampleSource(d)));
  const issues = await searchReadinessIssues(settings);
  const relevant = issues.filter(issue => {
    const components = issue.fields?.components ?? [];
    const names = components.length
      ? components.map(c => c.name)
      : [sources.get(issue.key.toUpperCase())?.serviceName];
    let used = false;
    for (const name of new Set(names)) {
      const group = name && groups.get(name.trim().toLowerCase());
      if (group && group.length < SERVICE_INCIDENT_LIMIT) {
        group.push(issue);
        used = true;
      }
    }
    return used;
  });
  const byIssue = await graphPeople(relevant, cloudId);
  return services.map(s => collectPeople(s, settings, groups.get(s.toLowerCase()) ?? [], byIssue));
}
