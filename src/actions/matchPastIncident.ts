import {
  formatActionOutput,
  formatMatchPastIncidentText,
  usableMatches,
} from '../shared/format';
import { matchIncidents } from '../shared/matcher';
import { listMergedIncidents } from '../services/incidents';

interface MatchPayload {
  symptom?: string;
  inputs?: { symptom?: string };
}

export async function handler(payload: MatchPayload): Promise<string> {
  try {
    const symptom = (payload?.symptom ?? payload?.inputs?.symptom ?? '').trim();
    if (symptom.length > 16000) return 'Shorten the symptom to at most 16,000 characters.';
    if (!symptom) {
      return "FireDrill couldn't match past incidents because no error or symptom was provided. Try passing a symptom like an error name or service name.";
    }

    const memory = await listMergedIncidents('asUser');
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
    return formatActionOutput(text, matches);
  } catch (err) {
    console.error('match-past-incident failed:', err);
    return "FireDrill couldn't search past incidents because of an internal error. Try again in a moment or check the FireDrill Library in Jira.";
  }
}
