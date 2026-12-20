import {
  formatActionOutput,
  formatRunbookSummary,
} from '../shared/format';
import { sanitizeSingleLine } from '../shared/sanitize';
import { findConfluencePage } from '../services/confluence';
import { filterVisibleDrills, sampleSource } from '../services/access';
import { getAllSettings, listDrills } from '../services/db';
import { isJudgeEdition } from '../services/editionFlags';
import { listMergedIncidents, publishedDrillsBySource } from '../services/incidents';
import { logEvent } from '../services/logger';

interface RunbookPayload {
  serviceName?: string;
  inputs?: { serviceName?: string };
}

const CONTROL_CHAR_RE = /[\r\n\u0000-\u001f\u007f]/;

export async function handler(payload: RunbookPayload): Promise<string> {
  const started = Date.now();
  try {
    const rawServiceName = payload?.serviceName ?? payload?.inputs?.serviceName;
    if (typeof rawServiceName !== 'string') {
      return "FireDrill couldn't load a runbook because no serviceName was provided. Try passing a service name.";
    }
    // Control characters and line breaks never name a service; rejecting them
    // stops a crafted serviceName from injecting new lines into MCP output (EXP-07).
    if (CONTROL_CHAR_RE.test(rawServiceName)) {
      return "FireDrill couldn't load a runbook because the serviceName is invalid (control characters and newlines are not allowed).";
    }
    const serviceName = rawServiceName.trim();
    if (!serviceName || serviceName.length > 255) {
    const rawServiceName = payload?.serviceName ?? payload?.inputs?.serviceName ?? '';
    const serviceName = typeof rawServiceName === 'string' ? sanitizeSingleLine(rawServiceName) : '';
    if (!serviceName || rawServiceName.trim().length > 255 || serviceName.length > 255) {
      return "FireDrill couldn't load a runbook because no serviceName was provided. Try passing a service name.";
    }

    const lower = serviceName.toLowerCase();
    const [history, settings] = await Promise.all([
      listDrills({ status: 'published', includeRetired: true }), getAllSettings(),
    ]);
    const drills = await filterVisibleDrills(history.filter(d => d.status === 'published'), settings.demoMode);
    // Only use retired source keys to suppress withdrawn advice. A revoked
    // page must not make a raw Jira remedy eligible for MCP again.
    const withdrawn = history.filter(d => d.status === 'retired' && !sampleSource(d))
      .map(d => d.sourceIncidentId.toUpperCase());
    const incidents = await listMergedIncidents('asUser', drills, undefined, withdrawn);

    const candidates = incidents.filter(i => i.service.toLowerCase() === lower);
    // Resolve replacements before filtering by service. A newer drill can rename the service.
    const latest = (sample: boolean) => Array.from(
      publishedDrillsBySource(drills.filter(d => sampleSource(d) === sample)).values(),
    ).filter(d => d.serviceName.toLowerCase() === lower);
    const real = latest(false);
    const hasReal = candidates.some(i => !i.isDemo) || real.length > 0;
    const scenarios = hasReal ? real : latest(true);
    const onlyDemo = !hasReal && (candidates.length > 0 || scenarios.length > 0);
    const matchingIncidents = candidates.filter(i => i.isDemo === onlyDemo);
    // A visible Jira incident already includes its current drill's advice, except for
    // lines removed from Jira. Reading the drill again would put those lines back.
    const linked = new Set(matchingIncidents.filter((i) => !i.isDemo).map((i) => i.drillId));
    const matchingDrills = scenarios.filter(d => !linked.has(d.drillId));

    const verifiedSteps = Array.from(
      new Set([
        ...matchingIncidents.map((i) => i.verifiedFix).filter(Boolean),
        ...matchingDrills.map((d) => d.verifiedFixSummary).filter(Boolean),
      ]),
    );
    const knownTraps = Array.from(
      new Set([
        ...matchingIncidents.map((i) => i.trap).filter(Boolean),
        ...matchingDrills.map((d) => d.doNotRepeatWarning).filter(Boolean),
      ]),
    );
    let runbookRef =
      matchingDrills.find((d) => d.runbookRef)?.runbookRef ??
      matchingIncidents.find((i) => i.runbookRef)?.runbookRef;

    let confluenceExcerpt: string | undefined;
    // Synthetic service names and runbook labels must not launch a real site search.
    if (isJudgeEdition() && !onlyDemo) {
      const page = await findConfluencePage(
        runbookRef ?? `Runbook ${serviceName}`,
        'asUser',
      );
      const expected = (runbookRef ?? `Runbook ${serviceName}`).trim();
      if (page && (page.id === expected || page.title.trim() === expected)) {
        confluenceExcerpt = page.excerpt;
        runbookRef = runbookRef ?? page.title;
      }
    }

    const result = {
      service: serviceName,
      verifiedSteps,
      knownTraps,
      ...(runbookRef ? { runbookRef } : {}),
      ...(confluenceExcerpt ? { confluenceExcerpt } : {}),
    };

    // Keep the existing JSON fields for clients. In the human summary each
    // remedy belongs to its own incident, even when the service is the same.
    const cases = [
      ...matchingIncidents.map(i => ({
        source: i.jiraIssueKey ?? i.id, symptom: i.title || i.symptoms,
        fix: i.verifiedFix, trap: i.trap, ref: i.runbookRef,
      })),
      ...matchingDrills.map(d => ({
        source: d.sourceIncidentId + ' (' + d.drillId + ')', symptom: d.alert.text,
        fix: d.verifiedFixSummary, trap: d.doNotRepeatWarning, ref: d.runbookRef,
      })),
    ].filter(c => c.fix || c.trap);
    const text = formatRunbookSummary({ ...result, cases });
    const hasHit = verifiedSteps.length > 0 || knownTraps.length > 0 || Boolean(confluenceExcerpt);
    await logEvent({
      kind: 'mcp',
      action: 'get-verified-runbook',
      outcome: hasHit ? 'hit' : 'miss',
      targetRef: lower,
      durationMs: Date.now() - started,
    });
    const notice = onlyDemo ? 'Sample runbook for practice only. Do not use this guidance in production.\n' : '';
    return formatActionOutput(notice + text, result, { untrustedEvidence: true });
  } catch (err) {
    console.error('get-verified-runbook failed:', err);
    await logEvent({
      kind: 'mcp',
      action: 'get-verified-runbook',
      outcome: 'error',
      reasonCode: 'internal_error',
      durationMs: Date.now() - started,
    });
    return "FireDrill couldn't retrieve the verified runbook because of an internal error. Try again or open the Drill Library in Jira.";
  }
}
