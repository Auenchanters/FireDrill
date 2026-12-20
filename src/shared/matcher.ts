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
const HEX_6_PLUS_RE = /^[0-9a-f]{8,}$/i;
/**
 * Upper bound on the text that is tokenised per call. Jira descriptions and
 * summaries are attacker-editable, so every entry point (MCP, issue panel,
 * Live Mode) caps its input to this many characters before matching.
 */
export const MAX_SYMPTOM_CHARS = 16_000;

/**
 * Upper bound on total incident-memory characters scanned per matchIncidents call
 * so a large batch of crafted high-entropy incidents cannot burn unbounded CPU/heap (EXP-14).
 */
export const MAX_TOTAL_MEMORY_CHARS = 160_000;

/** Truncates caller text to MAX_SYMPTOM_CHARS so one request cannot buy unbounded CPU. */
export function capSymptom(text: string): string {
  return text.length > MAX_SYMPTOM_CHARS ? text.slice(0, MAX_SYMPTOM_CHARS) : text;
}
const ERROR_TOKEN_RE = /\b(?:\w+(?:error|exception)|oomkilled|crashloopbackoff|econnrefused|etimedout)\b/gi;
const GENERIC = new Set(['error', 'errors', 'after', 'before', 'failed', 'api', 'service', 'http', 'during', 'normal', 'new', 'when', 'all', 'user', 'users', 'getting', 'partner']);

// Normalize common operational inflections without rewriting arbitrary identifiers.
const forms: Record<string, string> = {
  retries: 'retry', retrying: 'retry', timeouts: 'timeout', keys: 'key', rotated: 'rotation',
  rotate: 'rotation', rotating: 'rotation', tokens: 'token', workers: 'worker', webhooks: 'webhook',
  databases: 'db', database: 'db', connections: 'connection', conn: 'connection', errors: 'error',
  failures: 'failure', fails: 'failure', failed: 'failure', clients: 'client', rejected: 'reject',
  stalled: 'delayed', hanging: 'timeout', hook: 'webhook', exhausted: 'exhaust', exhausting: 'exhaust',
};
const canonical = (term: string) => Object.hasOwn(forms, term) ? forms[term] : term;

const isUpper = (c: number) => c >= 65 && c <= 90;
const isLower = (c: number) => c >= 97 && c <= 122;
const isDigit = (c: number) => c >= 48 && c <= 57;

function splitCamelCase(token: string): string[] {
  if (!/[A-Z]/.test(token)) return [token];
  const parts: string[] = [];
  let start = 0;
  for (let i = 1; i < token.length; i += 1) {
    const prev = token.charCodeAt(i - 1);
    const curr = token.charCodeAt(i);
    const next = i + 1 < token.length ? token.charCodeAt(i + 1) : -1;
    const boundary =
      ((isLower(prev) || isDigit(prev)) && isUpper(curr)) ||
      (isUpper(prev) && isUpper(curr) && isLower(next));
    if (boundary) {
      parts.push(token.slice(start, i));
      start = i;
    }
  }
  parts.push(token.slice(start));
  return parts;
}

function trimTrailingDots(word: string): string {
  let end = word.length;
  while (end > 0 && word.charCodeAt(end - 1) === 46) end -= 1;
  return end === word.length ? word : word.slice(0, end);
}

/**
 * True when the token holds three or more digits. A linear scan replaces the
 * earlier /(?:\D*\d){3,}/ regex, whose nested quantifiers backtracked quadratically
 * on long digit-free tokens such as "ab-ab-ab-..." (EXP-01).
 */
function hasThreeDigits(token: string): boolean {
  let digits = 0;
  for (let i = 0; i < token.length; i += 1) {
    const code = token.charCodeAt(i);
    if (code >= 48 && code <= 57 && ++digits >= 3) return true;
  }
  return false;
}

function shouldKeepToken(token: string): boolean {
  if (token.length < 2) return false;
  if (STOP_WORDS.has(token)) return false;
  if (/^(?:[45]\d{2}|\d{4,5}|x509|sha256|p999)$/.test(token)) return true;
  if (PURE_NUMBER_RE.test(token)) return false;
  if (HEX_6_PLUS_RE.test(token)) return false;
  if (hasThreeDigits(token)) return false;
  return true;
}

export function normalise(text: string): string[] {
  if (!text) return [];
  if (text.length > MAX_SYMPTOM_CHARS) text = capSymptom(text);

  const cleaned = text
    .replace(UUID_RE, ' ')
    .replace(ISO_TS_RE, ' ')
    .replace(CLOCK_TS_RE, ' ')
    .replace(/\btimed?\s+out\b/gi, 'timeout')
    .replace(/\b([45]\d{2})s\b/gi, '$1')
    .replace(/\b(?!ORA-)([A-Z]+)-\d+\b/g, '$1');

  const rawChunks = cleaned.split(/[^A-Za-z0-9_-]+/).filter(Boolean);
  const tokens: string[] = [];

  for (const chunk of rawChunks) {
    const lowerChunk = chunk.toLowerCase().replace(/_/g, '-');
    const hasJoiner = chunk.includes('-') || chunk.includes('_');

    if (hasJoiner) {
      if (shouldKeepToken(lowerChunk)) {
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
    const key = canonical(t);
    tf.set(key, (tf.get(key) ?? 0) + 1);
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

  const cappedSymptom = capSymptom(symptom);
  const queryTokens = normalise(cappedSymptom);
  const queryTf = termFrequencies(queryTokens);

  // Alerts repeat service names, titles and boilerplate. Reuse work only inside
  // this call, so no Jira text or caller permissions survive across requests.
  // Only cache short strings (service names, short titles) so unique high-entropy
  // symptom blobs are not retained in memory alongside document term maps.
  const parsed = new Map<string, string[]>();
  function tokens(text: string) {
    if (!text) return [];
    if (text.length <= 256) {
      let value = parsed.get(text);
      if (!value) {
        value = normalise(text).map(canonical);
        parsed.set(text, value);
      }
      return value;
    }
    return normalise(text).map(canonical);
  }

  let remainingChars = MAX_TOTAL_MEMORY_CHARS;
  const takeText = (text: string): string => {
    if (!text || remainingChars <= 0) return '';
    const capped = capSymptom(text);
    if (capped.length <= remainingChars) {
      remainingChars -= capped.length;
      return capped;
    }
    const slice = capped.slice(0, remainingChars);
    remainingChars = 0;
    return slice;
  };

  const df = new Map<string, number>();
  const scannedTexts: { title: string; symptoms: string }[] = [];
  const documents = memory.map(inc => {
    const counts = new Map<string, number>();
    const add = (terms: string[]) => {
      for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
    };
    const title = inc.symptoms !== inc.title && !inc.symptoms.startsWith(inc.title + '\n')
      ? takeText(inc.title)
      : '';
    const symptoms = takeText(inc.symptoms);
    const service = takeText(inc.service);
    scannedTexts.push({ title, symptoms });
    if (title) add(tokens(title));
    if (symptoms) add(tokens(symptoms));
    if (service) add(tokens(service));
    for (const term of counts.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    return counts;
  });
  const N = memory.length;
  const weights = new Map<string, number>();
  for (const [term, count] of df) weights.set(term, Math.log((N + 1) / (count + 1)) + 1);
  const unknownWeight = Math.log(N + 1) + 1;
  const idf = (term: string) => weights.get(term) ?? unknownWeight;

  const queryVec = buildTfIdfVector(queryTf, idf);
  const queryWords = new Set(cappedSymptom.toLowerCase().replaceAll('_', '-').split(/[^a-z0-9.-]+/).map(trimTrailingDots));
  const optServiceLower = opts?.service?.toLowerCase().trim().replaceAll('_', '-');
  const errorTokens = new Set(cappedSymptom.toLowerCase().match(ERROR_TOKEN_RE) ?? []);

  const results: MatchResult[] = [];

  for (let i = 0; i < memory.length; i++) {
    const inc = memory[i];
    const docTf = documents[i];
    let dot = 0;
    const matchedWithWeight: { term: string; weight: number }[] = [];
    for (const [term, qWeight] of queryVec.vec) {
      const count = docTf.get(term);
      if (count) {
        const weight = count * idf(term);
        dot += qWeight * weight;
        matchedWithWeight.push({ term, weight });
      }
    }
    let sumSq = 0;
    if (dot) {
      for (const [term, count] of docTf) {
        const weight = count * idf(term);
        sumSq += weight * weight;
      }
    }
    const docNorm = Math.sqrt(sumSq);
    const textSim =
      queryVec.norm > 0 && docNorm > 0
        ? dot / (queryVec.norm * docNorm)
        : 0;

    const service = inc.service.toLowerCase().trim().replaceAll('_', '-');
    const svc = !!service && (optServiceLower === service || queryWords.has(service));
    const scanned = scannedTexts[i];
    const err = errorTokens.size > 0 && (scanned.title || scanned.symptoms) && (`${scanned.title} ${scanned.symptoms}`.toLowerCase().match(ERROR_TOKEN_RE) ?? [])
      .some(tok => errorTokens.has(tok));
    if (!svc && !err && dot === 0) continue;
    // Component names identify where a problem occurred, not what failed. Count
    // independent symptom terms before boosting a match into the panel or Live Mode.
    const serviceTerms = new Set([service, ...service.split(/[-.]/).map(canonical)]);
    const clues = matchedWithWeight.filter(({ term }) =>
      !serviceTerms.has(term) && !GENERIC.has(term) && !term.includes('-')).length;
    const evidence = Math.min(1, textSim + Math.min(0.36, 0.14 * Math.max(0, clues - 1)));
    let score = Math.round(60 * evidence + (svc ? 30 : 0) + (err ? 10 : 0));
    if (!err && (clues === 0 || (clues === 1 && textSim < 0.18))) score = Math.min(29, score);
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

  results.sort((a, b) => b.score - a.score || a.incidentId.localeCompare(b.incidentId));
  return results.slice(0, limit);
}
