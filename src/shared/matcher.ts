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
const TIMED_OUT_RE = /\btimed?\s+out\b/gi;
const HTTP_PLURAL_RE = /\b([45]\d{2})s\b/gi;
const TICKET_KEY_RE = /\b(?!ORA-)([A-Z]+)-\d+\b/g;
/**
 * Upper bound on total incident-memory characters scanned per matchIncidents call
 * so a large batch of crafted high-entropy incidents cannot burn unbounded CPU/heap (EXP-14).
 */
export const MAX_TOTAL_MEMORY_CHARS = 160_000;

/** Truncates caller text to MAX_SYMPTOM_CHARS so one request cannot buy unbounded CPU. */
export function capSymptom(text: string): string {
  return capSymptomText(text);
}

/** Linear trailing-dot trim; replaces /\.+$/, which backtracks on long runs of dots. */
function trimTrailingDots(word: string): string {
  let end = word.length;
  while (end > 0 && word.charCodeAt(end - 1) === 46) end -= 1;
  return end === word.length ? word : word.slice(0, end);
}
const ERROR_TOKEN_RE = /\b(?:\w+(?:error|exception)|oomkilled|crashloopbackoff|econnrefused|etimedout)\b/gi;
const GENERIC = new Set(['error', 'errors', 'after', 'before', 'failed', 'api', 'service', 'http', 'during', 'normal', 'new', 'when', 'all', 'user', 'users', 'getting', 'partner']);

/** Upper bound on symptom/incident text passed into the matcher to keep CPU linear and bounded (EXP-01). */
export const MAX_SYMPTOM_CHARS = 16_000;

export function capSymptomText(text: string, maxChars: number = MAX_SYMPTOM_CHARS): string {
  if (!text) return '';
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}

// Normalize common operational inflections without rewriting arbitrary identifiers.
const forms: Record<string, string> = {
  retries: 'retry', retrying: 'retry', timeouts: 'timeout', keys: 'key', rotated: 'rotation',
  rotate: 'rotation', rotating: 'rotation', tokens: 'token', workers: 'worker', webhooks: 'webhook',
  databases: 'db', database: 'db', connections: 'connection', conn: 'connection', errors: 'error',
  failures: 'failure', fails: 'failure', failed: 'failure', clients: 'client', rejected: 'reject',
  stalled: 'delayed', hanging: 'timeout', hook: 'webhook', exhausted: 'exhaust', exhausting: 'exhaust',
};
const canonical = (term: string) => Object.hasOwn(forms, term) ? forms[term] : term;

/** Zero-regex O(n) token filter preserving exact digit/hex/status-code rules (EXP-01). */
function shouldKeepToken(token: string): boolean {
  const len = token.length;
  if (len < 2) return false;
  if (STOP_WORDS.has(token)) return false;
  if (token === 'x509' || token === 'sha256' || token === 'p999') return true;
  let digits = 0;
  let allDigits = true;
  let allHex = len >= 8;
  for (let i = 0; i < len; i += 1) {
    const c = token.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      digits += 1;
    } else {
      allDigits = false;
      if (allHex && !((c >= 97 && c <= 102) || (c >= 65 && c <= 70))) {
        allHex = false;
      }
    }
  }
  if (allDigits) {
    if (len === 3) {
      const c0 = token.charCodeAt(0);
      return c0 === 52 || c0 === 53;
    }
    return len === 4 || len === 5;
  }
  if (allHex) return false;
  return digits < 3;
}

function isTokenChar(c: number): boolean {
  return (
    (c >= 97 && c <= 122) || // a-z
    (c >= 65 && c <= 90) ||  // A-Z
    (c >= 48 && c <= 57) ||  // 0-9
    c === 95 ||              // _
    c === 45                 // -
  );
}

/** Emits strictly O(n) camelCase/acronym lowercase tokens directly into `out` without intermediate arrays. */
function emitCamelTokens(text: string, start: number, end: number, out: string[]): void {
  if (end - start < 2) return;
  let hasUpper = false;
  for (let i = start; i < end; i += 1) {
    const c = text.charCodeAt(i);
    if (c >= 65 && c <= 90) {
      hasUpper = true;
      break;
    }
  }
  if (!hasUpper) {
    const tok = text.slice(start, end);
    if (shouldKeepToken(tok)) out.push(tok);
    return;
  }
  let segStart = start;
  for (let i = start + 1; i < end; i += 1) {
    const curr = text.charCodeAt(i);
    if (curr < 65 || curr > 90) continue;
    const prev = text.charCodeAt(i - 1);
    const splitAfterLowerOrDigit = (prev >= 97 && prev <= 122) || (prev >= 48 && prev <= 57);
    const next = i + 1 < end ? text.charCodeAt(i + 1) : 0;
    const splitBeforeAcronymEnd = prev >= 65 && prev <= 90 && next >= 97 && next <= 122;
    if (splitAfterLowerOrDigit || splitBeforeAcronymEnd) {
      const sub = text.slice(segStart, i).toLowerCase();
      if (shouldKeepToken(sub)) out.push(sub);
      segStart = i;
    }
  }
  const tail = text.slice(segStart, end).toLowerCase();
  if (shouldKeepToken(tail)) out.push(tail);
}

export function normalise(text: string): string[] {
  if (!text) return [];
  const bounded = capSymptomText(text);

  // Single-pass scan to skip inapplicable full-string regex passes.
  let hasDigit = false;
  let hasColon = false;
  let hasHyphen = false;
  let hasT = false;
  for (let i = 0; i < bounded.length; i += 1) {
    const c = bounded.charCodeAt(i);
    if (c >= 48 && c <= 57) hasDigit = true;
    else if (c === 58) hasColon = true;
    else if (c === 45) hasHyphen = true;
    else if (c === 116 || c === 84) hasT = true;
  }

  let cleaned = bounded;
  if (hasDigit && hasHyphen) {
    cleaned = cleaned.replace(UUID_RE, ' ').replace(ISO_TS_RE, ' ');
  }
  if (hasDigit && hasColon) {
    cleaned = cleaned.replace(CLOCK_TS_RE, ' ');
  }
  if (hasT) {
    cleaned = cleaned.replace(TIMED_OUT_RE, 'timeout');
  }
  if (hasDigit) {
    cleaned = cleaned.replace(HTTP_PLURAL_RE, '$1');
    if (hasHyphen) cleaned = cleaned.replace(TICKET_KEY_RE, '$1');
  }

  const tokens: string[] = [];
  const len = cleaned.length;
  let i = 0;
  while (i < len) {
    while (i < len && !isTokenChar(cleaned.charCodeAt(i))) i += 1;
    if (i >= len) break;
    const chunkStart = i;
    let hasJoiner = false;
    let hasUnderscore = false;
    let hasUpper = false;
    while (i < len) {
      const c = cleaned.charCodeAt(i);
      if (!isTokenChar(c)) break;
      if (c === 45) hasJoiner = true;
      else if (c === 95) {
        hasJoiner = true;
        hasUnderscore = true;
      } else if (c >= 65 && c <= 90) {
        hasUpper = true;
      }
      i += 1;
    }
    const chunkEnd = i;
    if (hasJoiner) {
      let lowerChunk = cleaned.slice(chunkStart, chunkEnd);
      if (hasUpper) lowerChunk = lowerChunk.toLowerCase();
      if (hasUnderscore) lowerChunk = lowerChunk.replace(/_/g, '-');
      if (shouldKeepToken(lowerChunk)) {
        tokens.push(lowerChunk);
      }
      let p = chunkStart;
      while (p < chunkEnd) {
        while (p < chunkEnd && (cleaned.charCodeAt(p) === 45 || cleaned.charCodeAt(p) === 95)) p += 1;
        if (p >= chunkEnd) break;
        const partStart = p;
        while (p < chunkEnd && cleaned.charCodeAt(p) !== 45 && cleaned.charCodeAt(p) !== 95) p += 1;
        emitCamelTokens(cleaned, partStart, p, tokens);
      }
    } else {
      emitCamelTokens(cleaned, chunkStart, chunkEnd, tokens);
    }
  }

  return tokens;
}

export interface MatchExplanation {
  result: MatchResult;
  breakdown: {
    textSimPoints: number;
    clueBoostPoints: number;
    serviceBonusPoints: number;
    errorTokenBonusPoints: number;
    rawScore: number;
    cappedByInsufficientClues: boolean;
    independentClueCount: number;
    matchedErrorTokens: string[];
    termWeights: { term: string; sharePct: number }[];
  };
  matchedSpans: { field: 'title' | 'symptoms'; snippet: string; terms: string[] }[];
}

export interface ThresholdPoint {
  threshold: number;
  qualifyingCount: number;
  strongCount: number;
}

export interface CorpusThresholdPoint {
  threshold: number;
  truePositives: number;
  falsePositives: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function highlightTokens(
  text: string,
  matchedTerms: readonly string[],
): { text: string; matched: boolean }[] {
  if (!text) return [];
  const terms = Array.from(
    new Set(
      matchedTerms
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length >= 2),
    ),
  );
  if (terms.length === 0) return [{ text, matched: false }];

  // Expand canonical forms back to inflections so highlighted words match real text.
  const expanded = new Set<string>(terms);
  for (const [surface, canon] of Object.entries(forms)) {
    if (expanded.has(canon)) expanded.add(surface);
  }
  const ordered = [...expanded].sort((a, b) => b.length - a.length);
  const re = new RegExp(`(${ordered.map(escapeRegex).join('|')})`, 'gi');
  const out: { text: string; matched: boolean }[] = [];
  let cursor = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    const raw = m[0];
    // Respect word/separator boundaries so "db" doesn't highlight inside "debug".
    const prev = idx > 0 ? text[idx - 1] : '';
    const next = idx + raw.length < text.length ? text[idx + raw.length] : '';
    const isWordBoundary =
      (!prev || !/[A-Za-z0-9]/.test(prev) || (/[a-z]/.test(prev) && /[A-Z]/.test(raw[0]))) &&
      (!next || !/[A-Za-z0-9]/.test(next) || (/[a-z]/.test(raw[raw.length - 1]) && /[A-Z]/.test(next)));
    if (!isWordBoundary) continue;
    if (idx > cursor) out.push({ text: text.slice(cursor, idx), matched: false });
    out.push({ text: raw, matched: true });
    cursor = idx + raw.length;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), matched: false });
  return out.length > 0 ? out : [{ text, matched: false }];
}

function extractSnippet(text: string, terms: readonly string[], maxLen = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const lower = clean.toLowerCase();
  let bestIdx = -1;
  for (const t of terms) {
    const idx = lower.indexOf(t.toLowerCase());
    if (idx >= 0 && (bestIdx === -1 || idx < bestIdx)) bestIdx = idx;
  }
  if (bestIdx <= 40) return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
  const start = Math.max(0, bestIdx - 40);
  const slice = clean.slice(start, start + maxLen - 2).trim();
  return `${start > 0 ? '…' : ''}${slice}${start + maxLen - 2 < clean.length ? '…' : ''}`;
}

function scoreCandidates(
  symptom: string,
  memory: IncidentMemory[],
  opts?: { service?: string; limit?: number; includeDetails?: boolean },
): MatchExplanation[] {
  const N = memory.length;
  if (N === 0) return [];

  const limit = opts?.limit ?? 3;
  if (limit <= 0) return [];
  const includeDetails = opts?.includeDetails ?? true;

  const cappedSymptom = capSymptom(symptom);
  const queryTokens = normalise(cappedSymptom);

  // Assign dense integer term IDs: query terms occupy 0..Q-1 so document ingestion
  // detects query overlap in O(1) without allocating a Map per document.
  const termToId = new Map<string, number>();
  const idToTerm: string[] = [];
  const queryCounts: number[] = [];
  const dfArr: number[] = [];
  const seenStamp: number[] = [];

  for (let i = 0; i < queryTokens.length; i += 1) {
    const term = canonical(queryTokens[i]);
    let id = termToId.get(term);
    if (id === undefined) {
      id = idToTerm.length;
      termToId.set(term, id);
      idToTerm.push(term);
      queryCounts.push(1);
      dfArr.push(0);
      seenStamp.push(0);
    } else {
      queryCounts[id] += 1;
    }
  }
  const Q = idToTerm.length;

  const getOrCreateId = (term: string): number => {
    let id = termToId.get(term);
    if (id === undefined) {
      id = idToTerm.length;
      termToId.set(term, id);
      idToTerm.push(term);
      dfArr.push(0);
      seenStamp.push(0);
    }
    return id;
  };

  // Alerts repeat service names, titles and boilerplate. Reuse work only inside
  // this call, so no Jira text or caller permissions survive across requests.
  // Only cache short strings (<= 256 chars) so unique high-entropy blobs stay uncached.
  const parsedIds = new Map<string, number[]>();
  const EMPTY_IDS: number[] = [];
  function tokenIds(text: string): number[] {
    if (!text) return EMPTY_IDS;
    if (text.length <= 256) {
      let ids = parsedIds.get(text);
      if (!ids) {
        const toks = normalise(text);
        ids = new Array<number>(toks.length);
        for (let k = 0; k < toks.length; k += 1) {
          ids[k] = getOrCreateId(canonical(toks[k]));
        }
        parsedIds.set(text, ids);
      }
      return ids;
    }
    const toks = normalise(text);
    const ids = new Array<number>(toks.length);
    for (let k = 0; k < toks.length; k += 1) {
      ids[k] = getOrCreateId(canonical(toks[k]));
    }
    return ids;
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

  const scannedTitle = new Array<string>(N);
  const scannedSymptoms = new Array<string>(N);
  // Only store token slices for documents that share at least one query term.
  const overlappingDocs: ([number[], number[], number[]] | null)[] = new Array(N).fill(null);

  for (let i = 0; i < N; i += 1) {
    const inc = memory[i];
    const title = inc.symptoms !== inc.title &&
      !(inc.symptoms.length > inc.title.length &&
        inc.symptoms.charCodeAt(inc.title.length) === 10 &&
        inc.symptoms.startsWith(inc.title))
      ? takeText(inc.title)
      : '';
    const symptoms = takeText(inc.symptoms);
    const service = takeText(inc.service);
    scannedTitle[i] = title;
    scannedSymptoms[i] = symptoms;

    const tIds = title ? tokenIds(title) : EMPTY_IDS;
    const sIds = symptoms ? tokenIds(symptoms) : EMPTY_IDS;
    const vIds = service ? tokenIds(service) : EMPTY_IDS;

    const stamp = i + 1;
    let hasQueryMatch = false;
    for (let k = 0; k < tIds.length; k += 1) {
      const id = tIds[k];
      if (id < Q) hasQueryMatch = true;
      if (seenStamp[id] !== stamp) {
        seenStamp[id] = stamp;
        dfArr[id] += 1;
      }
    }
    for (let k = 0; k < sIds.length; k += 1) {
      const id = sIds[k];
      if (id < Q) hasQueryMatch = true;
      if (seenStamp[id] !== stamp) {
        seenStamp[id] = stamp;
        dfArr[id] += 1;
      }
    }
    for (let k = 0; k < vIds.length; k += 1) {
      const id = vIds[k];
      if (id < Q) hasQueryMatch = true;
      if (seenStamp[id] !== stamp) {
        seenStamp[id] = stamp;
        dfArr[id] += 1;
      }
    }
    if (hasQueryMatch) {
      overlappingDocs[i] = [tIds, sIds, vIds];
    }
  }

  const V = idToTerm.length;
  const idfArr = new Float64Array(V);
  const logBase = N + 1;
  for (let id = 0; id < V; id += 1) {
    idfArr[id] = Math.log(logBase / (dfArr[id] + 1)) + 1;
  }

  const queryWeights = new Float64Array(Q);
  let querySumSq = 0;
  for (let id = 0; id < Q; id += 1) {
    const w = queryCounts[id] * idfArr[id];
    queryWeights[id] = w;
    querySumSq += w * w;
  }
  const queryNorm = Math.sqrt(querySumSq);

  const queryWords = new Set(
    cappedSymptom.toLowerCase().replaceAll('_', '-').split(/[^a-z0-9.-]+/).map(trimTrailingDots),
  );
  const optServiceLower = opts?.service?.toLowerCase().trim().replaceAll('_', '-');
  const rawErrorMatches = cappedSymptom.toLowerCase().match(ERROR_TOKEN_RE);
  const errorMatchers: { tok: string; re: RegExp }[] = [];
  if (rawErrorMatches) {
    const seenErr = new Set<string>();
    for (const tok of rawErrorMatches) {
      if (!seenErr.has(tok)) {
        seenErr.add(tok);
        errorMatchers.push({ tok, re: new RegExp(`\\b${tok}\\b`, 'i') });
      }
    }
  }

  // Reusable scratch arrays for TF accumulation on the small subset of overlapping docs (zero per-doc Map).
  const tfStamp = new Int32Array(V);
  const tfCount = new Int32Array(V);
  const docUniqueIds: number[] = [];
  const serviceNormCache = new Map<string, { norm: string; terms: Set<string> }>();
  const getServiceInfo = (raw: string) => {
    let info = serviceNormCache.get(raw);
    if (!info) {
      const norm = raw.toLowerCase().trim().replaceAll('_', '-');
      const terms = new Set<string>([norm]);
      for (const part of norm.split(/[-.]/)) terms.add(canonical(part));
      info = { norm, terms };
      serviceNormCache.set(raw, info);
    }
    return info;
  };

  interface ScoredCandidate {
    inc: IncidentMemory;
    score: number;
    rawScore: number;
    textSimPoints: number;
    clueBoostPoints: number;
    serviceBonusPoints: number;
    errorTokenBonusPoints: number;
    cappedByInsufficientClues: boolean;
    clues: number;
    matchedErrorTokens: string[];
    matchedWithWeight: { term: string; weight: number }[];
  }

  const candidates: ScoredCandidate[] = [];

  // Cache error-token match bitmask for repeated short strings (<= 256 chars, up to 30 query error tokens).
  const errMaskCache = errorMatchers.length > 0 && errorMatchers.length <= 30 ? new Map<string, number>() : null;
  const getErrMask = (text: string): number => {
    if (!text) return 0;
    if (errMaskCache && text.length <= 256) {
      const cached = errMaskCache.get(text);
      if (cached !== undefined) return cached;
      let mask = 0;
      for (let e = 0; e < errorMatchers.length; e += 1) {
        if (errorMatchers[e].re.test(text)) mask |= 1 << e;
      }
      errMaskCache.set(text, mask);
      return mask;
    }
    let mask = 0;
    for (let e = 0; e < errorMatchers.length; e += 1) {
      if (errorMatchers[e].re.test(text)) mask |= 1 << e;
    }
    return mask;
  };

  for (let i = 0; i < N; i += 1) {
    const inc = memory[i];
    const docToks = overlappingDocs[i];
    const svcInfo = getServiceInfo(inc.service);
    const service = svcInfo.norm;
    const svc = !!service && (optServiceLower === service || queryWords.has(service));

    let matchedErrorTokens: string[] = [];
    if (errorMatchers.length > 0 && (scannedTitle[i] || scannedSymptoms[i])) {
      const st = scannedTitle[i];
      const ss = scannedSymptoms[i];
      if (errMaskCache) {
        const mask = getErrMask(st) | getErrMask(ss);
        if (mask !== 0) {
          for (let e = 0; e < errorMatchers.length; e += 1) {
            if (mask & (1 << e)) matchedErrorTokens.push(errorMatchers[e].tok);
          }
        }
      } else {
        for (let e = 0; e < errorMatchers.length; e += 1) {
          const em = errorMatchers[e];
          if ((st && em.re.test(st)) || (ss && em.re.test(ss))) {
            matchedErrorTokens.push(em.tok);
          }
        }
      }
    }
    const err = matchedErrorTokens.length > 0;
    if (!svc && !err && docToks === null) continue;

    let dot = 0;
    let sumSq = 0;
    const matchedWithWeight: { term: string; weight: number }[] = [];

    if (docToks !== null) {
      const stamp = i + 1;
      docUniqueIds.length = 0;
      for (let g = 0; g < 3; g += 1) {
        const arr: number[] = docToks[g];
        for (let k = 0; k < arr.length; k += 1) {
          const id = arr[k];
          if (tfStamp[id] !== stamp) {
            tfStamp[id] = stamp;
            tfCount[id] = 1;
            docUniqueIds.push(id);
          } else {
            tfCount[id] += 1;
          }
        }
      }
      for (let u = 0; u < docUniqueIds.length; u += 1) {
        const id = docUniqueIds[u];
        const weight = tfCount[id] * idfArr[id];
        sumSq += weight * weight;
        if (id < Q) {
          dot += queryWeights[id] * weight;
          matchedWithWeight.push({ term: idToTerm[id], weight });
        }
      }
    }

    const docNorm = Math.sqrt(sumSq);
    const textSim =
      queryNorm > 0 && docNorm > 0
        ? dot / (queryNorm * docNorm)
        : 0;

    if (!svc && !err && dot === 0) continue;

    // Component names identify where a problem occurred, not what failed. Count
    // independent symptom terms before boosting a match into the panel or Live Mode.
    let clues = 0;
    for (let m = 0; m < matchedWithWeight.length; m += 1) {
      const term = matchedWithWeight[m].term;
      if (!svcInfo.terms.has(term) && !GENERIC.has(term) && !term.includes('-')) {
        clues += 1;
      }
    }
    const evidence = Math.min(1, textSim + Math.min(0.36, 0.14 * Math.max(0, clues - 1)));
    const serviceBonusPoints = svc ? 30 : 0;
    const errorTokenBonusPoints = err ? 10 : 0;
    const rawScore = Math.round(60 * evidence + serviceBonusPoints + errorTokenBonusPoints);
    const cappedByInsufficientClues = !err && (clues === 0 || (clues === 1 && textSim < 0.18));
    const score = cappedByInsufficientClues ? Math.min(29, rawScore) : rawScore;
    if (score <= 0) continue;

    const evidencePoints = rawScore - serviceBonusPoints - errorTokenBonusPoints;
    const textSimPoints = Math.min(evidencePoints, Math.round(60 * Math.min(1, textSim)));
    const clueBoostPoints = Math.max(0, evidencePoints - textSimPoints);

    candidates.push({
      inc,
      score,
      rawScore,
      textSimPoints,
      clueBoostPoints,
      serviceBonusPoints,
      errorTokenBonusPoints,
      cappedByInsufficientClues,
      clues,
      matchedErrorTokens,
      matchedWithWeight,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.inc.id.localeCompare(b.inc.id));
  const top = candidates.length > limit ? candidates.slice(0, limit) : candidates;

  // Defer term sorting, share percentages, and snippet extraction to the top `limit` winners only.
  return top.map((c) => {
    const { inc, matchedWithWeight } = c;
    matchedWithWeight.sort((a, b) => b.weight - a.weight);
    const matchedTerms = matchedWithWeight.slice(0, 6).map((m) => m.term);

    let termWeights: { term: string; sharePct: number }[] = [];
    const matchedSpans: MatchExplanation['matchedSpans'] = [];
    if (includeDetails) {
      let totalWeight = 0;
      for (let k = 0; k < matchedWithWeight.length; k += 1) totalWeight += matchedWithWeight[k].weight;
      termWeights = matchedWithWeight.slice(0, 8).map((item) => ({
        term: item.term,
        sharePct: totalWeight > 0 ? Math.round((item.weight / totalWeight) * 100) : 0,
      }));
      if (inc.title) {
        matchedSpans.push({
          field: 'title',
          snippet: extractSnippet(inc.title, matchedTerms, 160),
          terms: matchedTerms,
        });
      }
      if (inc.symptoms && inc.symptoms !== inc.title) {
        matchedSpans.push({
          field: 'symptoms',
          snippet: extractSnippet(inc.symptoms, matchedTerms, 200),
          terms: matchedTerms,
        });
      }
    }

    return {
      result: {
        incidentId: inc.id,
        title: inc.title,
        score: c.score,
        matchedTerms,
        service: inc.service,
        trap: inc.trap,
        verifiedFix: inc.verifiedFix,
        ...(inc.runbookRef !== undefined ? { runbookRef: inc.runbookRef } : {}),
        ...(inc.drillId !== undefined ? { drillId: inc.drillId } : {}),
      },
      breakdown: {
        textSimPoints: c.textSimPoints,
        clueBoostPoints: c.clueBoostPoints,
        serviceBonusPoints: c.serviceBonusPoints,
        errorTokenBonusPoints: c.errorTokenBonusPoints,
        rawScore: c.rawScore,
        cappedByInsufficientClues: c.cappedByInsufficientClues,
        independentClueCount: c.clues,
        matchedErrorTokens: c.matchedErrorTokens,
        termWeights,
      },
      matchedSpans,
    };
  });
}

export function matchIncidents(
  symptom: string,
  memory: IncidentMemory[],
  opts?: { service?: string; limit?: number },
): MatchResult[] {
  return scoreCandidates(symptom, memory, { ...opts, includeDetails: false }).map((item) => item.result);
}

export function explainMatches(
  symptom: string,
  memory: IncidentMemory[],
  opts?: { service?: string; limit?: number },
): MatchExplanation[] {
  return scoreCandidates(symptom, memory, { ...opts, includeDetails: true });
}

export function sweepThresholds(
  scores: readonly number[],
  min = 40,
  max = 90,
  step = 5,
): ThresholdPoint[] {
  const safeStep = Math.max(1, Math.floor(step));
  const points: ThresholdPoint[] = [];
  for (let t = min; t <= max; t += safeStep) {
    let qualifyingCount = 0;
    let strongCount = 0;
    for (const s of scores) {
      if (s >= t) qualifyingCount += 1;
      if (s >= Math.max(t, 60)) strongCount += 1;
    }
    points.push({ threshold: t, qualifyingCount, strongCount });
  }
  return points;
}

export function evaluateCorpusThresholds(
  queries: readonly { symptom: string; service?: string; expectedIncidentId: string | null }[],
  memory: IncidentMemory[],
  min = 40,
  max = 90,
  step = 5,
): CorpusThresholdPoint[] {
  const tops = queries.map((q) => ({
    expected: q.expectedIncidentId,
    top: matchIncidents(q.symptom, memory, { service: q.service, limit: 1 })[0] ?? null,
  }));
  const safeStep = Math.max(1, Math.floor(step));
  const out: CorpusThresholdPoint[] = [];
  for (let t = min; t <= max; t += safeStep) {
    let truePositives = 0;
    let falsePositives = 0;
    for (const { expected, top } of tops) {
      if (!top || top.score < t) continue;
      if (expected && top.incidentId === expected) truePositives += 1;
      else falsePositives += 1;
    }
    out.push({ threshold: t, truePositives, falsePositives });
  }
  return out;
}
