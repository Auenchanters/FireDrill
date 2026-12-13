import type { IncidentMemory, MatchResult, ServiceReadiness } from './types';

// Below this score a match is coincidence, such as one shared word. Showing its fix could
// send someone the wrong way, so every caller treats it as no match.
export const MIN_MATCH_SCORE = 30;
export const STRONG_MATCH_SCORE = 60;

export function usableMatches(matches: MatchResult[]): MatchResult[] {
  return matches.filter((m) => m.score >= MIN_MATCH_SCORE);
}

export function formatActionOutput(text: string, data: unknown): string {
  return `${text}\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\``;
}

export function formatMatchDetails(
  match: MatchResult,
  resolvedByNames: string[] = [],
  opts?: { strongThreshold?: number },
): string {
  const strongThreshold = opts?.strongThreshold ?? STRONG_MATCH_SCORE;
  const header =
    match.score >= strongThreshold ? 'Best match' : 'Possible match';
  const lines: string[] = [
    `${header}: ${match.incidentId} (${match.score}%) — "${match.title}" on ${match.service}.`,
    `DO NOT: ${match.trap || 'No trap recorded.'}`,
    `VERIFIED FIX: ${match.verifiedFix || 'No verified fix recorded.'}${match.runbookRef ? ` (${match.runbookRef})` : ''}`,
  ];

  const tail: string[] = [];
  if (match.drillId) {
    tail.push(`Practise it: ${match.drillId}.`);
  }
  if (resolvedByNames.length > 0) {
    tail.push(`People who fixed it before: ${resolvedByNames.join(', ')}.`);
  }
  if (tail.length > 0) {
    lines.push(tail.join(' '));
  }

  return lines.join('\n');
}

export function formatMatchPastIncidentText(
  symptom: string,
  matches: MatchResult[],
  totalIncidentsInMemory: number,
  resolvedByByIncidentId: Record<string, string[]> = {},
): string {
  if (matches.length === 0 || matches[0].score < MIN_MATCH_SCORE) {
    return `No past incident matches "${symptom}". FireDrill has ${totalIncidentsInMemory} incidents in memory.`;
  }

  const top = matches[0];
  return formatMatchDetails(top, resolvedByByIncidentId[top.incidentId] ?? []);
}

export function formatLiveModeCommentText(
  match: MatchResult,
  resolvedByNames: string[] = [],
): string {
  const body = formatMatchDetails(match, resolvedByNames);
  const footer = match.drillId
    ? `— FireDrill (automatic, posted once). Practise it: ${match.drillId}.`
    : '— FireDrill (automatic, posted once). No drill yet: open the FireDrill panel → Turn into drill.';
  return `${body}\n${footer}`;
}

export function formatSaveDrillFailure(errors: string[]): string {
  const numbered = errors.map((err, i) => `${i + 1}. ${err}`).join('\n');
  return `The drill was NOT saved. Fix these and call save-drill-scenario again:\n${numbered}`;
}

export function formatSaveDrillSuccess(
  drillId: string,
  title: string,
  serviceName: string,
): string {
  return `Saved draft ${drillId} ("${title}" on ${serviceName}). A human can review and publish it in the FireDrill Library.`;
}

export function formatReadinessSummary(r: ServiceReadiness): string {
  const drillText =
    r.publishedDrillIds.length > 0
      ? r.publishedDrillIds.join(', ')
      : 'none';
  const responderList =
    r.responders.length > 0
      ? r.responders
          .map((p) => `${p.displayName} (${p.drilled ? 'drilled' : 'not yet drilled'})`)
          .join(', ')
      : 'none recorded';
  return [
    `Readiness for ${r.service}: ${r.drilledCount} of ${r.responderCount} responders drilled in the last 90 days.`,
    `Published drills: ${drillText}. Last drill: ${r.lastDrillAt ?? 'never'}.`,
    `Responders: ${responderList}.`,
  ].join('\n');
}

export function formatRespondersSummary(r: ServiceReadiness): string {
  if (r.responders.length === 0) {
    return `No responders recorded yet for ${r.service}.`;
  }
  const names = r.responders
    .map((p) => `${p.displayName}${p.drilled ? ' [drilled]' : ''}`)
    .join(', ');
  return `Responders for ${r.service} (${r.drilledCount} of ${r.responderCount} drilled): ${names}.`;
}

export function formatRunbookSummary(input: {
  service: string;
  verifiedSteps: string[];
  knownTraps: string[];
  runbookRef?: string;
}): string {
  const ref = input.runbookRef ? ` (${input.runbookRef})` : '';
  const steps =
    input.verifiedSteps.length > 0
      ? input.verifiedSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')
      : 'None recorded.';
  const traps =
    input.knownTraps.length > 0
      ? input.knownTraps.map((t) => `- ${t}`).join('\n')
      : 'None recorded.';

  return [
    `Verified runbook for ${input.service}${ref}:`,
    `Verified steps:\n${steps}`,
    `Known traps to avoid:\n${traps}`,
  ].join('\n');
}

export function formatIncidentDetailsSummary(
  incident: IncidentMemory,
  services: string[],
): string {
  return [
    `Incident ${incident.id} (${incident.service}): ${incident.title}`,
    `Symptoms: ${incident.symptoms}`,
    `Known trap: ${incident.trap || 'None recorded.'}`,
    `Verified fix: ${incident.verifiedFix || 'None recorded.'}`,
    `Known services: ${services.length > 0 ? services.join(', ') : incident.service}`,
  ].join('\n');
}
