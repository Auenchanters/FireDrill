import {
  formatActionOutput,
  formatRunbookSummary,
} from '../shared/format';
import { findConfluencePage } from '../services/confluence';
import { sampleSource, visibleDrills as listDrills } from '../services/access';
import { isJudgeEdition } from '../services/editionFlags';
import { listMergedIncidents, publishedDrillsBySource } from '../services/incidents';

interface RunbookPayload {
  serviceName?: string;
  inputs?: { serviceName?: string };
}

export async function handler(payload: RunbookPayload): Promise<string> {
  try {
    const serviceName = (
      payload?.serviceName ??
      payload?.inputs?.serviceName ??
      ''
    ).trim();
    if (!serviceName || serviceName.length > 255) {
      return "FireDrill couldn't load a runbook because no serviceName was provided. Try passing a service name.";
    }

    const lower = serviceName.toLowerCase();
    const drills = await listDrills({ status: 'published' });
    const incidents = await listMergedIncidents('asUser', drills);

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
      if (page) {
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

    const text = formatRunbookSummary(result);
    const notice = onlyDemo ? 'Sample runbook for practice only. Do not use this guidance in production.\n' : '';
    return formatActionOutput(notice + text, result);
  } catch (err) {
    console.error('get-verified-runbook failed:', err);
    return "FireDrill couldn't retrieve the verified runbook because of an internal error. Try again or open the Drill Library in Jira.";
  }
}
