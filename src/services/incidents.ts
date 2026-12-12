import type { IncidentMemory } from '../shared/types';
import { getAllSettings, listIncidents as listDbIncidents } from './db';
import { getDemoRespondersForService } from './demo';
import { findRespondersViaGraph } from './graph';
import {
  extractTrapAndFix,
  searchResolvedIncidents,
  searchResolvedServiceIssues,
  type AuthMode,
} from './jira';

// SQL can add drill guidance to a visible issue. Jira owns the current description
// and assignee, including when the user can no longer see either field.
export function enrichVisibleIncident(
  current: IncidentMemory,
  saved: IncidentMemory | null,
): IncidentMemory {
  if (
    !saved || saved.isDemo || current.isDemo ||
    (saved.jiraIssueKey ?? saved.id) !== (current.jiraIssueKey ?? current.id)
  ) {
    return current;
  }
  // Real rows snapshot the Jira description as postmortem. Only fall back to
  // separately saved guidance, never a line since removed from that description.
  const previous = saved.postmortem ? extractTrapAndFix(saved.postmortem) : null;
  return {
    ...current,
    trap: current.trap || (saved.trap === previous?.trap ? '' : saved.trap),
    verifiedFix: current.verifiedFix ||
      (saved.verifiedFix === previous?.verifiedFix ? '' : saved.verifiedFix),
    runbookRef: current.runbookRef ?? saved.runbookRef,
    drillId: current.drillId ?? saved.drillId,
  };
}

export async function listMergedIncidents(
  mode: AuthMode = 'asUser',
): Promise<IncidentMemory[]> {
  const settings = await getAllSettings();
  // The current search defines visibility for this caller, even when it returns
  // nothing after a permission change or a failed Jira request.
  const jiraIncidents = await searchResolvedIncidents(settings, mode);
  if (!jiraIncidents.length && !settings.demoMode) return [];

  const merged = new Map(jiraIncidents.map((incident) => [incident.id, incident]));
  for (const saved of await listDbIncidents()) {
    if (saved.isDemo) {
      if (settings.demoMode && !merged.has(saved.id)) merged.set(saved.id, saved);
      continue;
    }
    const key = saved.jiraIssueKey ?? saved.id;
    const current = merged.get(key);
    if (current) merged.set(key, enrichVisibleIncident(current, saved));
  }

  return Array.from(merged.values()).sort((a, b) =>
    b.occurredAt.localeCompare(a.occurredAt),
  );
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
  const issues = await searchResolvedServiceIssues(
    service,
    settings,
    opts?.allowGraph ? 'asUser' : 'asApp',
  );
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
