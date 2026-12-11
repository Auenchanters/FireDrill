import type { IncidentMemory, MatchResult } from './types';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'at',
  'for',
  'is',
  'are',
  'was',
  'were',
  'be',
  'it',
  'this',
  'that',
  'with',
  'from',
  'by',
  'as',
]);

const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const ISO_TS_RE =
  /\b\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/gi;
const CLOCK_TS_RE = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
const PURE_NUMBER_RE = /^\d+$/;
const HEX_6_PLUS_RE = /^[0-9a-f]{6,}$/i;
const THREE_DIGITS_RE = /(?:\D*\d){3,}/;
const ERROR_TOKEN_RE = /\b\w+(?:Error|Exception)\b/g;

function splitCamelCase(token: string): string[] {
  return token
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/\s+/)
    .filter(Boolean);
}

function shouldKeepToken(token: string): boolean {
  if (token.length < 2) return false;
  if (STOP_WORDS.has(token)) return false;
  if (PURE_NUMBER_RE.test(token)) return false;
  if (HEX_6_PLUS_RE.test(token)) return false;
  if (THREE_DIGITS_RE.test(token)) return false;
  return true;
}

export function normalise(text: string): string[] {
  if (!text) return [];

  const cleaned = text
    .replace(UUID_RE, ' ')
    .replace(ISO_TS_RE, ' ')
    .replace(CLOCK_TS_RE, ' ');

  const rawChunks = cleaned.split(/[^A-Za-z0-9_-]+/).filter(Boolean);
  const tokens: string[] = [];

  for (const chunk of rawChunks) {
    const lowerChunk = chunk.toLowerCase();
    const hasJoiner = chunk.includes('-') || chunk.includes('_');

    if (hasJoiner) {
      if (chunk.includes('-') && shouldKeepToken(lowerChunk)) {
        tokens.push(lowerChunk);
      }
      const parts = chunk.split(/[-_]+/).filter(Boolean);
      for (const part of parts) {
        for (const sub of splitCamelCase(part)) {
          const low = sub.toLowerCase();
          if (shouldKeepToken(low)) {
            tokens.push(low);
          }
        }
      }
    } else {
      for (const sub of splitCamelCase(chunk)) {
        const low = sub.toLowerCase();
        if (shouldKeepToken(low)) {
          tokens.push(low);
        }
      }
    }
  }

  return tokens;
}

function termFrequencies(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) ?? 0) + 1);
  }
  return tf;
}

function buildTfIdfVector(
  tf: Map<string, number>,
  idf: (term: string) => number,
): { vec: Map<string, number>; norm: number } {
  const vec = new Map<string, number>();
  let sumSq = 0;
  for (const [term, count] of tf.entries()) {
    const weight = count * idf(term);
    vec.set(term, weight);
    sumSq += weight * weight;
  }
  return { vec, norm: Math.sqrt(sumSq) };
}

export function matchIncidents(
  symptom: string,
  memory: IncidentMemory[],
  opts?: { service?: string; limit?: number },
): MatchResult[] {
  if (memory.length === 0) return [];

  const limit = opts?.limit ?? 3;
  if (limit <= 0) return [];

  const queryTokens = normalise(symptom);
  const queryTf = termFrequencies(queryTokens);

  const docTokenLists = memory.map((inc) =>
    normalise(`${inc.title} ${inc.symptoms} ${inc.service}`),
  );

  const df = new Map<string, number>();
  for (const docTokens of docTokenLists) {
    for (const term of new Set(docTokens)) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const N = memory.length;
  const idf = (term: string): number =>
    Math.log((N + 1) / ((df.get(term) ?? 0) + 1)) + 1;

  const queryVec = buildTfIdfVector(queryTf, idf);
  const symptomLower = symptom.toLowerCase();
  const optServiceLower = opts?.service?.toLowerCase();
  const errorTokens = symptom.match(ERROR_TOKEN_RE) ?? [];

  const results: MatchResult[] = [];

  for (let i = 0; i < memory.length; i++) {
    const inc = memory[i];
    const docTf = termFrequencies(docTokenLists[i]);
    const docVec = buildTfIdfVector(docTf, idf);

    let dot = 0;
    const matchedWithWeight: { term: string; weight: number }[] = [];
    for (const [term, qWeight] of queryVec.vec.entries()) {
      const dWeight = docVec.vec.get(term);
      if (dWeight !== undefined) {
        dot += qWeight * dWeight;
        matchedWithWeight.push({ term, weight: dWeight });
      }
    }

    const textSim =
      queryVec.norm > 0 && docVec.norm > 0
        ? dot / (queryVec.norm * docVec.norm)
        : 0;

    const incServiceLower = inc.service.toLowerCase();
    const svc =
      (optServiceLower !== undefined && optServiceLower === incServiceLower) ||
      symptomLower.includes(incServiceLower)
        ? 1
        : 0;

    const incSymptomsLower = inc.symptoms.toLowerCase();
    const err = errorTokens.some((tok) =>
      incSymptomsLower.includes(tok.toLowerCase()),
    )
      ? 1
      : 0;

    const score = Math.round(100 * (0.6 * textSim + 0.3 * svc + 0.1 * err));
    if (score <= 0) continue;

    matchedWithWeight.sort((a, b) => b.weight - a.weight);
    const matchedTerms = matchedWithWeight.slice(0, 6).map((m) => m.term);

    results.push({
      incidentId: inc.id,
      title: inc.title,
      score,
      matchedTerms,
      service: inc.service,
      trap: inc.trap,
      verifiedFix: inc.verifiedFix,
      ...(inc.runbookRef !== undefined ? { runbookRef: inc.runbookRef } : {}),
      ...(inc.drillId !== undefined ? { drillId: inc.drillId } : {}),
    });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}
