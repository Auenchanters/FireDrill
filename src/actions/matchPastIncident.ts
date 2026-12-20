import {
  formatActionOutput,
  formatMatchPastIncidentText,
  usableMatches,
} from '../shared/format';
import { MAX_SYMPTOM_CHARS, matchIncidents } from '../shared/matcher';
import { listMergedIncidents } from '../services/incidents';
import { logEvent } from '../services/logger';

interface MatchPayload {
  symptom?: string;
  inputs?: { symptom?: string };
}

export async function handler(payload: MatchPayload): Promise<string> {
  const started = Date.now();
  try {
    const rawSymptom = payload?.symptom ?? payload?.inputs?.symptom;
    if (typeof rawSymptom !== 'string') {
      return "FireDrill couldn't match past incidents because no error or symptom was provided. Try passing a symptom like an error name or service name.";
    }
    const symptom = rawSymptom.trim();
    if (symptom.length > 16000) return 'Shorten the symptom to at most 16,000 characters.';
    const symptom = (payload?.symptom ?? payload?.inputs?.symptom ?? '').trim();
    if (symptom.length > MAX_SYMPTOM_CHARS) return 'Shorten the symptom to at most 16,000 characters.';
    if (!symptom) {
      return "FireDrill couldn't match past incidents because no error or symptom was provided. Try passing a symptom like an error name or service name.";
    }

    const visible = await listMergedIncidents('asUser');
    const real = visible.filter(i => !i.isDemo);
    const memory = real.length ? real : visible;
    const matches = usableMatches(matchIncidents(symptom, memory, { limit: 3 }));

    const resolvedByById: Record<string, string[]> = {};
    for (const inc of memory) {
      resolvedByById[inc.id] = inc.resolvedBy.map((p) => p.displayName);
    }

    const text = formatMatchPastIncidentText(
      symptom,
      matches,
      memory.length,
      resolvedByById,
    );
    await logEvent({
      kind: 'mcp',
      action: 'match-past-incident',
      outcome: matches.length > 0 ? 'hit' : 'miss',
      targetRef: matches[0]?.service?.toLowerCase() ?? 'unmatched',
      score: matches[0]?.score ?? 0,
      durationMs: Date.now() - started,
    });
    const notice = !real.length && matches.length ? 'Sample incident for practice only. Do not use this guidance in production.\n' : '';
    return formatActionOutput(notice + text, matches, { untrustedEvidence: true });
  } catch (err) {
    console.error('match-past-incident failed:', err);
    await logEvent({
      kind: 'mcp',
      action: 'match-past-incident',
      outcome: 'error',
      reasonCode: 'internal_error',
      durationMs: Date.now() - started,
    });
    return "FireDrill couldn't search past incidents because of an internal error. Try again in a moment or check the FireDrill Library in Jira.";
  }
}
