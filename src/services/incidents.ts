import type { IncidentMemory } from '../shared/types';
import { getAllSettings, listIncidents as listDbIncidents } from './db';
import { getDemoRespondersForService } from './demo';
import { findRespondersViaGraph } from './graph';
import {
  searchResolvedIncidents,
  searchResolvedServiceIssues,
  type AuthMode,
} from './jira';

export async function listMergedIncidents(
  mode: AuthMode = 'asUser',
): Promise<IncidentMemory[]> {
  const settings = await getAllSettings();
  const dbIncidents = await listDbIncidents();

  const merged = new Map<string, IncidentMemory>();
  for (const inc of dbIncidents) {
    if (!settings.demoMode && inc.isDemo) continue;
    merged.set(inc.id, inc);
  }

  // Real-mode incident memory: also read resolved Jira incidents (max 100)
  const jiraIncidents = await searchResolvedIncidents(settings, mode);
  for (const jiraInc of jiraIncidents) {
    const existing = merged.get(jiraInc.id);
    if (!existing) {
      merged.set(jiraInc.id, jiraInc);
    } else {
      // Preserve enriched trap/fix/drillId saved in Forge SQL
      merged.set(jiraInc.id, {
        ...jiraInc,
        trap: existing.trap || jiraInc.trap,
        verifiedFix: existing.verifiedFix || jiraInc.verifiedFix,
        postmortem: existing.postmortem || jiraInc.postmortem,
        runbookRef: existing.runbookRef || jiraInc.runbookRef,
        drillId: existing.drillId || jiraInc.drillId,
        resolvedBy:
          existing.resolvedBy.length > 0
            ? existing.resolvedBy
            : jiraInc.resolvedBy,
      });
    }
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
