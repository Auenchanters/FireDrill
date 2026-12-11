import type { IncidentMemory } from '../shared/types';
import { getAllSettings, listIncidents as listDbIncidents } from './db';
import { getDemoRespondersForService } from './demo';
import { findRespondersViaGraph } from './graph';
import {
  getJiraRespondersForService,
  searchResolvedIncidents,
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
  opts?: { allowGraph?: boolean; cloudId?: string; issueIds?: string[] },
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

  // Try Teamwork Graph as the signed-in user when allowed (never in triggers)
  if (opts?.allowGraph && opts.cloudId && opts.issueIds && opts.issueIds.length > 0) {
    const aris = opts.issueIds.map(
      (id) => `ari:cloud:jira:${opts.cloudId}:issue/${id}`,
    );
    const graphResponders = await findRespondersViaGraph(aris);
    for (const r of graphResponders) {
      byAccount.set(r.accountId, r);
    }
  }

  // Fallback / supplement from Jira REST assignees on resolved incidents of that service
  const jiraResponders = await getJiraRespondersForService(
    service,
    settings,
    opts?.allowGraph ? 'asUser' : 'asApp',
  );
  for (const r of jiraResponders) {
    if (!byAccount.has(r.accountId)) {
      byAccount.set(r.accountId, r);
    }
  }

  // Also include resolvedBy records stored in SQL incident memory for this service
  const dbIncidents = await listDbIncidents();
  for (const inc of dbIncidents) {
    if (!settings.demoMode && inc.isDemo) continue;
    if (inc.service.toLowerCase() !== service.toLowerCase()) continue;
    for (const person of inc.resolvedBy) {
      if (!byAccount.has(person.accountId)) {
        byAccount.set(person.accountId, {
          accountId: person.accountId,
          displayName: person.displayName,
          isDemo: inc.isDemo,
        });
      }
    }
  }

  return Array.from(byAccount.values());
}
