import { SITE_INCIDENT_LIMIT } from '../shared/readiness';
import { guidanceFromText } from '../shared/draft';
import { capSymptomText } from '../shared/matcher';
import api, { getAppContext, route } from '@forge/api';
import type { IncidentMemory } from '../shared/types';
import type { SettingsMap } from './db';
import { installationKey } from './installation';

export type AuthMode = 'asUser' | 'asApp';

export interface JiraIssueLike {
  key: string;
  id?: string;
  fields?: {
    summary?: string;
    description?: unknown;
    issuetype?: { name?: string } | null;
    labels?: string[];
    components?: { name?: string }[];
    assignee?: { accountId?: string; displayName?: string } | null;
    status?: { name?: string; statusCategory?: { key?: string; name?: string } } | null;
    created?: string;
    resolutiondate?: string | null;
  };
}

export interface IncidentIssueSummary {
  key: string;
  summary: string;
  resolved: boolean;
}

const BLOCK_NODE_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'codeBlock',
  'blockquote',
  'tableRow',
]);

export function adfToText(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) {
    return node.map(adfToText).filter(Boolean).join('\n');
  }
  if (typeof node !== 'object') return '';

  const rec = node as Record<string, unknown>;
  if (rec.type === 'text' && typeof rec.text === 'string') {
    return rec.text;
  }
  if (rec.type === 'hardBreak') {
    return '\n';
  }
  if (rec.type === 'inlineCard' && isRecord(rec.attrs) && typeof rec.attrs.url === 'string') {
    return rec.attrs.url;
  }
  if (Array.isArray(rec.content)) {
    const parts = rec.content.map(adfToText).filter((p) => p.length > 0);
    const sep =
      typeof rec.type === 'string' && BLOCK_NODE_TYPES.has(rec.type) ? '' : '\n';
    if (rec.type === 'tableRow') return parts.join(': ');
    if (rec.type === 'listItem' || rec.type === 'blockquote') return parts.join('\n');
    return parts.join(sep);
  }
  return '';
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function textToAdf(text: string): {
  type: 'doc';
  version: 1;
  content: { type: 'paragraph'; content: { type: 'text'; text: string }[] }[];
} {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const paragraphs = (lines.length > 0 ? lines : [' ']).map((line) => ({
    type: 'paragraph' as const,
    content: [{ type: 'text' as const, text: line }],
  }));

  return {
    type: 'doc',
    version: 1,
    content: paragraphs,
  };
}

export function isIncident(
  issue: JiraIssueLike | null | undefined,
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
): boolean {
  if (!issue?.fields) return false;

  const targetType = settings.incidentIssueType.trim().toLowerCase();
  const actualType = issue.fields.issuetype?.name?.trim().toLowerCase() ?? '';
  if (targetType.length > 0 && actualType === targetType) {
    return true;
  }

  const targetLabel = settings.incidentLabel.trim().toLowerCase();
  const labels = issue.fields.labels ?? [];
  if (
    targetLabel.length > 0 &&
    labels.some((l) => l.trim().toLowerCase() === targetLabel)
  ) {
    return true;
  }

  return false;
}

export function extractTrapAndFix(text: string): {
  trap: string;
  verifiedFix: string;
} {
  return guidanceFromText(text);
}

function escapeJqlString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildIncidentJql(
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
  siteIssueTypes: string[],
  // component: null finds issues that have none.
  opts?: { onlyResolved?: boolean; component?: string | null },
): string {
  const typeLower = settings.incidentIssueType.trim().toLowerCase();
  const hasType =
    typeLower.length > 0 &&
    siteIssueTypes.some((t) => t.trim().toLowerCase() === typeLower);

  const clauses: string[] = [];
  if (hasType) {
    clauses.push(`issuetype = "${escapeJqlString(settings.incidentIssueType)}"`);
  }
  const label = settings.incidentLabel.trim() || 'incident';
  clauses.push(`labels = "${escapeJqlString(label)}"`);

  const parts: string[] = [`(${clauses.join(' OR ')})`];
  if (opts?.onlyResolved) {
    parts.push('statusCategory = Done');
  }
  if (opts?.component === null) {
    parts.push('component is EMPTY');
  } else if (opts?.component) {
    parts.push(`component = "${escapeJqlString(opts.component)}"`);
  }

  const orderBy = opts?.onlyResolved ? 'ORDER BY resolved DESC' : 'ORDER BY updated DESC';
  return `${parts.join(' AND ')} ${orderBy}`;
}

// Stands in for the service when a Jira issue has no component.
export const UNKNOWN_SERVICE = 'general';

export function mapJiraIssueToIncident(issue: JiraIssueLike): IncidentMemory {
  const summary = issue.fields?.summary ?? issue.key;
  const descText = adfToText(issue.fields?.description).trim();
  const { trap, verifiedFix } = extractTrapAndFix(descText);
  const service =
    issue.fields?.components?.[0]?.name?.trim() || UNKNOWN_SERVICE;
  const assignee = issue.fields?.assignee;
  const resolvedBy =
    assignee?.accountId && assignee?.displayName
      ? [{ accountId: assignee.accountId, displayName: assignee.displayName }]
      : [];

  return {
    id: issue.key,
    jiraIssueKey: issue.key,
    service,
    title: summary,
    symptoms: capSymptomText(descText ? `${summary}\n${descText}` : summary),
    trap,
    verifiedFix,
    ...(descText ? { postmortem: descText } : {}),
    resolvedBy,
    occurredAt:
      issue.fields?.resolutiondate ??
      issue.fields?.created ??
      new Date().toISOString(),
    isDemo: false,
  };
}

function getClient(mode: AuthMode) {
  return mode === 'asApp' ? api.asApp() : api.asUser();
}

// Jira filters issue types by project permissions. Reuse the in-flight lookup across
// parallel calls in one invocation, never for the next person on the same site or a different auth mode.
const issueTypesByInstallation = new Map<string, { invocationId: string; mode: AuthMode; promise: Promise<string[]> }>();

function safeInvocationId(): string | undefined {
  try {
    return getAppContext()?.invocationId;
  } catch {
    return undefined;
  }
}

export async function getSiteIssueTypes(
  mode: AuthMode = 'asUser',
): Promise<string[]> {
  const invocationId = safeInvocationId();
  const key = installationKey();
  const cacheKey = `${key}:${mode}`;
  const cached = invocationId ? issueTypesByInstallation.get(cacheKey) : undefined;
  if (invocationId && cached?.invocationId === invocationId && cached.mode === mode) return cached.promise;

  const promise = (async () => {
    try {
      const res = await getClient(mode).requestJira(
        route`/rest/api/3/issuetype`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) return [];
      const data = (await res.json()) as { name?: string }[];
      return Array.from(
        new Set(
          (Array.isArray(data) ? data : [])
            .map((item) => item.name?.trim())
            .filter((n): n is string => Boolean(n)),
        ),
      );
    } catch (err) {
      console.warn('getSiteIssueTypes failed:', err);
      return [];
    }
  })();
  if (invocationId) {
    issueTypesByInstallation.set(cacheKey, { invocationId, mode, promise });
  }
  return promise;
}

const DEFAULT_ISSUE_FIELDS =
  'summary,description,issuetype,labels,components,assignee,status,created,resolutiondate';

export async function getJiraIssue(
  issueKey: string,
  mode: AuthMode = 'asUser',
  fields: string = DEFAULT_ISSUE_FIELDS,
): Promise<JiraIssueLike | null> {
  // Forge route blocks path chars but lets control chars through; validate the key here too.
  if (!validIssueKey(issueKey)) return null;
  try {
    const res = await getClient(mode).requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=${fields}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return null;
    return (await res.json()) as JiraIssueLike;
  } catch (err) {
    console.warn(`getJiraIssue(${issueKey}) failed:`, err);
    return null;
  }
}

/** Web addresses linked to an issue, including its Confluence pages. */
export async function getLinkedUrls(issueKey: string, mode: AuthMode = 'asUser'): Promise<string[]> {
  if (!validIssueKey(issueKey)) return [];
  try {
    const res = await getClient(mode).requestJira(
      route`/rest/api/3/issue/${issueKey}/remotelink`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return [];
    const links = (await res.json()) as { object?: { url?: string } }[];
    return links.flatMap((link) => link.object?.url ?? []);
  } catch (err) {
    console.warn(`getLinkedUrls(${issueKey}) failed:`, err);
    return [];
  }
}

async function runJqlSearch(
  jql: string,
  maxResults: number,
  mode: AuthMode,
  fields = ['summary', 'description', 'issuetype', 'labels', 'components', 'assignee', 'status', 'created', 'resolutiondate'],
): Promise<JiraIssueLike[]> {
  try {
    const issues: JiraIssueLike[] = [];
    const seen = new Set<string>();
    let nextPageToken: string | undefined;
    do {
      const res = await getClient(mode).requestJira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ jql, maxResults: maxResults - issues.length, fields, nextPageToken }),
      });
      if (!res.ok) throw new Error(`Jira search returned ${res.status}`);
      const data = (await res.json()) as { issues?: JiraIssueLike[]; nextPageToken?: string };
      if (!Array.isArray(data.issues)) throw new Error('Incomplete Jira search response.');
      issues.push(...data.issues);
      nextPageToken = data.nextPageToken;
      if (!nextPageToken) break;
      if (seen.has(nextPageToken)) throw new Error('Jira search repeated a page.');
      seen.add(nextPageToken);
    } while (issues.length < maxResults && seen.size < 10);
    return issues.slice(0, maxResults);
  } catch (err) {
    console.warn('FireDrill: Jira search unavailable.');
    throw new Error('Jira search is unavailable. Try again or check your project access.');
  }
}

// Check at the point of use. Never cache a permission decision across Forge invocations.
export async function isJiraAdmin(): Promise<boolean> {
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/mypermissions?permissions=ADMINISTER`,
      { headers: { Accept: 'application/json' } },
    );
    if (!response.ok) return false;
    const body = await response.json() as { permissions?: { ADMINISTER?: { havePermission?: unknown } } };
    return body.permissions?.ADMINISTER?.havePermission === true;
  } catch {
    return false;
  }
}

export function validIssueKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]*-\d+$/i.test(value) && value.length <= 100;
}

// Per-invocation cache of Jira issue-key visibility (strictly scoped to installation + invocationId).
// Stores in-flight Promises so parallel callers in Promise.all coalesce onto one JQL request.
const visibleKeysCache = new Map<string, { invocationId: string; checked: Map<string, Promise<boolean>> }>();

export async function visibleIssueKeys(sources: string[]): Promise<Set<string>> {
  const keys = [...new Set(sources.filter(validIssueKey).map(key => key.toUpperCase()))];
  if (keys.length === 0) return new Set<string>();

  const invocationId = safeInvocationId();
  const site = invocationId ? installationKey() : undefined;
  let checkedMap: Map<string, Promise<boolean>> | undefined;
  if (invocationId && site) {
    const entry = visibleKeysCache.get(site);
    if (entry?.invocationId === invocationId) {
      checkedMap = entry.checked;
    } else {
      checkedMap = new Map<string, Promise<boolean>>();
      visibleKeysCache.set(site, { invocationId, checked: checkedMap });
    }
  }

  const pending: { key: string; promise: Promise<boolean> }[] = [];
  const missing: string[] = [];
  for (const key of keys) {
    const known = checkedMap?.get(key);
    if (known) pending.push({ key, promise: known });
    else missing.push(key);
  }

  if (missing.length > 0) {
    const batches: string[][] = [];
    for (let i = 0; i < missing.length; i += 50) {
      batches.push(missing.slice(i, i + 50));
    }
    const batchPromises = batches.map((batch) =>
      runJqlSearch(`key in (${batch.join(',')})`, batch.length, 'asUser', ['key'])
        .then((issues) => new Set(issues.map((issue) => issue.key.toUpperCase()))),
    );
    for (let i = 0; i < batches.length; i += 1) {
      const bp = batchPromises[i];
      for (const k of batches[i]) {
        const keyPromise = bp.then((found) => found.has(k));
        pending.push({ key: k, promise: keyPromise });
        if (checkedMap) {
          checkedMap.set(k, keyPromise);
          const mapRef = checkedMap;
          keyPromise.catch(() => {
            if (mapRef.get(k) === keyPromise) mapRef.delete(k);
          });
        }
      }
    }
  }

  const results = await Promise.all(pending.map((item) => item.promise));
  const visible = new Set<string>();
  for (let i = 0; i < pending.length; i += 1) {
    if (results[i]) visible.add(pending[i].key);
  }
  return visible;
}

export async function searchResolvedIncidents(
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
  mode: AuthMode = 'asUser',
  project?: string,
): Promise<IncidentMemory[]> {
  const issueTypes = await getSiteIssueTypes(mode);
  const jql = buildIncidentJql(settings, issueTypes, { onlyResolved: true });
  if (project && !/^[A-Z][A-Z0-9_]*$/i.test(project)) return [];
  const scope = project ? `project = "${project}" AND level is EMPTY AND ` : '';
  const issues = await runJqlSearch(scope + jql, 100, mode);
  return issues.map(mapJiraIssueToIncident);
}

export async function listRecentIncidentIssues(
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
  mode: AuthMode = 'asUser',
): Promise<IncidentIssueSummary[]> {
  const issueTypes = await getSiteIssueTypes(mode);
  const jql = buildIncidentJql(settings, issueTypes, { onlyResolved: false });
  const issues = await runJqlSearch(jql, 30, mode, ['summary', 'status']);
  return issues.map((issue) => ({
    key: issue.key,
    summary: issue.fields?.summary ?? issue.key,
    resolved: issue.fields?.status?.statusCategory?.key === 'done',
  }));
}

// One permission-filtered, paged query for the readiness table. Avoid reading
// descriptions and postmortems for a view that only needs people and components.
export async function searchReadinessIssues(settings: SettingsMap): Promise<JiraIssueLike[]> {
  const jql = buildIncidentJql(settings, await getSiteIssueTypes('asUser'), { onlyResolved: true });
  return runJqlSearch(jql, SITE_INCIDENT_LIMIT, 'asUser', ['assignee', 'components']);
}

export async function searchResolvedServiceIssues(
  service: string,
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
  mode: AuthMode = 'asUser',
): Promise<JiraIssueLike[]> {
  const issueTypes = await getSiteIssueTypes(mode);
  const jql = buildIncidentJql(settings, issueTypes, {
    onlyResolved: true,
    component: service,
  });
  return runJqlSearch(jql, 50, mode, ['assignee']);
}

export async function searchResolvedIssuesWithoutComponent(
  settings: Pick<SettingsMap, 'incidentIssueType' | 'incidentLabel'>,
  mode: AuthMode = 'asUser',
): Promise<JiraIssueLike[]> {
  const issueTypes = await getSiteIssueTypes(mode);
  const jql = buildIncidentJql(settings, issueTypes, { onlyResolved: true, component: null });
  return runJqlSearch(jql, 100, mode, ['assignee']);
}

export async function postJiraComment(
  issueKey: string,
  text: string,
  mode: AuthMode = 'asApp',
): Promise<boolean> {
  if (!validIssueKey(issueKey)) return false;
  try {
    const res = await getClient(mode).requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: textToAdf(text) }),
      },
    );
    if (!res.ok) {
      console.warn(`postJiraComment(${issueKey}) returned ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(`postJiraComment(${issueKey}) failed:`, err);
    return false;
  }
}
