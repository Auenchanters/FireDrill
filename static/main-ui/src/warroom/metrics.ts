/**
 * FD-044: pull the measurable numbers out of a clue line so the War Room log can show them
 * as telemetry chips, and build a series when the same metric appears again later in a drill.
 *
 * Deliberately conservative. We only report a number when the text says what it measures:
 * `clients=812`, `CPU 98%`, `93% of worker time`, `RedisTimeoutError: 1,240`, or a number sitting
 * next to one of the ops nouns below. Everything else ("3 days ago", "Five people", "kid=2026-11")
 * is left alone. Nothing here invents a value: every point plotted was written in the drill.
 *
 * Pure module — no DOM, no React — so it is unit-tested from `test/warroom/metrics.test.ts`.
 */

export interface ClueMetric {
  /** Normalised label, used to match the same metric across log lines. */
  key: string;
  /** Label as shown on the chip. */
  label: string;
  value: number;
  /** '', '%', 'ms', 's' or '/min'. */
  unit: string;
  /** Number as written in the clue, plus its unit: "812", "98%", "0.4 s", "1,240/min". */
  display: string;
  /** Optional parenthetical baseline parsed from "(normal 120)" or "(baseline 0.4 s)". */
  baseline?: number;
  baselineDisplay?: string;
  deltaPct?: number;
  deltaDisplay?: string;
  tone?: 'danger' | 'neutral' | 'good';
}

/** Ops nouns a bare number may attach to. Longest first so "queue depth" beats "queue". */
const NOUNS = [
  'queue depth',
  'connections',
  'connection',
  'clients',
  'latency',
  'webhooks',
  'timeouts',
  'requests',
  'sessions',
  'retries',
  'workers',
  'tickets',
  'orders',
  'errors',
  'users',
  'queue',
];

/** Words that are never the name of a metric, so "fall back to 0.1%" has no label. */
const NOT_A_LABEL = new Set([
  'to', 'of', 'than', 'below', 'above', 'at', 'by', 'in', 'on', 'is', 'are', 'was', 'were',
  'the', 'a', 'an', 'and', 'or', 'but', 'exactly', 'about', 'under', 'over', 'passes', 'hits',
  'reaches', 'now', 'back', 'only', 'every', 'all', 'with', 'for', 'from', 'drops', 'drop',
  'including', 'than', 'least', 'most', 'up', 'down', 'per', 'into', 'out', 'still', 'already',
]);

/** "40% of them" names no metric. */
const RELATIVE_PRONOUNS = new Set(['who', 'that', 'which', 'whom', 'them', 'us', 'it', 'these', 'those']);

/** Trimmed off the end of a two-word label: "mobile users are" → "mobile users". */
const TRAILING_VERBS = new Set([
  'is', 'are', 'was', 'were', 'has', 'have', 'had', 'will', 'can', 'keep', 'keeps', 'stay',
  'stays', 'get', 'gets', 'go', 'goes', 'do', 'does', 'spent', 'stuck', 'left', 'remain',
  'remains', 'fail', 'fails', 'failing', 'now', 'still',
]);

const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;

/** How far from a noun a bare number may sit and still belong to it. */
const NOUN_WINDOW = 26;

function toNumber(raw: string): number {
  return Number(raw.replace(/,/g, ''));
}

function normaliseKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, ' ');
}

function formatDisplay(raw: string, unit: string): string {
  if (!unit) return raw;
  if (unit === '%') return `${raw}%`;
  if (unit === '/min' || unit === '/s') return `${raw}${unit}`;
  return `${raw} ${unit}`;
}

/**
 * True when the number counts time, people or steps rather than measuring the service:
 * "drops for 2 minutes", "Five people", "step 2".
 */
function countsSomethingElse(text: string, numEnd: number): boolean {
  return /^\s*(minutes?|mins?|hours?|days?|weeks?|months?|years?|people|persons?|steps?|times?)\b/.test(
    text.slice(numEnd, numEnd + 12),
  );
}

/** Unit written immediately after a number, if any. */
function unitAfter(text: string, end: number): { unit: string; end: number } {
  const rest = text.slice(end, end + 14);
  const m = /^\s*(%|ms\b|s\b|per minute|per second|\/min)/.exec(rest);
  if (!m) return { unit: '', end };
  const token = m[1];
  const unit =
    token === 'per minute' ? '/min' : token === 'per second' ? '/s' : token === 'ms' ? 'ms' : token === 's' ? 's' : token;
  return { unit, end: end + m[0].length };
}

/** Strips the "[02:09] " stamp drills put at the front of a clue. */
export function stripClueTimestamp(message: string): string {
  return message.replace(/^\s*\[\d{1,2}:\d{2}\]\s*/, '');
}

interface Span {
  start: number;
  end: number;
  metric: ClueMetric;
}

function overlaps(spans: Span[], start: number, end: number): boolean {
  return spans.some((s) => start < s.end && end > s.start);
}

const DESTRUCTIVE_RE = /\b(?:dropped|failed|fails|failing|lost|deleted|rejected|timed?\s+out|timeout|timeouts|error|errors|exhausted|saturated|crashed|killed|503|500)\b/i;
const RECOVERY_RE = /\b(?:drop(?:s|ped)?\s+to|back\s+to|recovers?|recovered|stabilis|stabiliz|normalis|normaliz|drained|resolved)\b/i;

function enrichMetricContext(text: string, start: number, end: number, metric: ClueMetric): ClueMetric {
  const after = text.slice(end, end + 36);
  const around = text.slice(Math.max(0, start - 28), Math.min(text.length, end + 36));
  let baseline: number | undefined;
  let baselineDisplay: string | undefined;
  let deltaPct: number | undefined;
  let deltaDisplay: string | undefined;

  const baseMatch = /^\s*\(\s*(?:normal|baseline|usual|typically)\s+(?:is\s+)?(\d[\d,]*(?:\.\d+)?)\s*(%|ms\b|s\b|\/min|\/s)?\s*\)/i.exec(after);
  if (baseMatch) {
    const rawBase = baseMatch[1];
    const baseUnit = baseMatch[2] ?? metric.unit;
    const baseVal = toNumber(rawBase);
    if (Number.isFinite(baseVal) && baseVal > 0) {
      baseline = baseVal;
      baselineDisplay = formatDisplay(rawBase, baseUnit);
      const ratioScale =
        metric.unit === 's' && baseUnit === 'ms' ? 1000 : metric.unit === 'ms' && baseUnit === 's' ? 0.001 : 1;
      const comparableValue = metric.value * ratioScale;
      deltaPct = Math.round(((comparableValue - baseVal) / baseVal) * 100);
      const sign = deltaPct >= 0 ? '+' : '';
      deltaDisplay = `${sign}${deltaPct}% vs ${baselineDisplay}`;
    }
  }

  let tone: 'danger' | 'neutral' | 'good' = 'neutral';
  if (RECOVERY_RE.test(around)) {
    tone = 'good';
  } else if (
    DESTRUCTIVE_RE.test(around) ||
    (deltaPct !== undefined && deltaPct >= 50) ||
    (metric.unit === '%' && metric.value >= 90)
  ) {
    tone = 'danger';
  } else if (deltaPct !== undefined && deltaPct <= -20) {
    tone = 'good';
  }

  return {
    ...metric,
    ...(baseline !== undefined ? { baseline, baselineDisplay, deltaPct, deltaDisplay } : {}),
    tone,
  };
}

/**
 * Metrics named in one clue line, in the order they are written, at most two per line
 * so the log stays readable.
 */
export function extractMetrics(message: string): ClueMetric[] {
  const text = stripClueTimestamp(message).replace(/\b\d[\d,]*,,[\d,]*/g, ' ');
  const spans: Span[] = [];

  const add = (start: number, end: number, metric: ClueMetric): void => {
    if (['step', 'port', 'id'].includes(metric.key)) return;
    if (!Number.isFinite(metric.value) || overlaps(spans, start, end)) return;
    spans.push({ start, end, metric: enrichMetricContext(text, start, end, metric) });
  };

  // 1. label=value  →  clients=812   (skips kid=2026-11: a dash after the number means it is an id)
  for (const m of text.matchAll(new RegExp(String.raw`\b([A-Za-z][A-Za-z_-]{2,18})\s*=\s*(${NUM})`, 'g'))) {
    const start = m.index ?? 0;
    const numEnd = start + m[0].length;
    if (text[numEnd] === '-' || countsSomethingElse(text, numEnd)) continue;
    const { unit, end } = unitAfter(text, numEnd);
    add(start, end, {
      key: normaliseKey(m[1]),
      label: m[1],
      value: toNumber(m[2]),
      unit,
      display: formatDisplay(m[2], unit),
    });
  }

  // 2. LABEL 98%  →  CPU 98%
  for (const m of text.matchAll(new RegExp(String.raw`\b([A-Za-z][A-Za-z-]{1,18})\s+(${NUM})\s*%`, 'g'))) {
    if (NOT_A_LABEL.has(m[1].toLowerCase())) continue;
    const start = m.index ?? 0;
    add(start, start + m[0].length, {
      key: normaliseKey(m[1]),
      label: m[1],
      value: toNumber(m[2]),
      unit: '%',
      display: `${m[2]}%`,
    });
  }

  // 3. 93% of worker time
  for (const m of text.matchAll(
    new RegExp(String.raw`(${NUM})\s*%\s+of\s+(?:the\s+)?([a-z]+(?:\s+[a-z]+)?)`, 'g'),
  )) {
    const words = m[2].split(/\s+/);
    if (RELATIVE_PRONOUNS.has(words[0])) continue;
    if (words.length > 1 && TRAILING_VERBS.has(words[words.length - 1])) words.pop();
    const label = words.join(' ');
    const start = m.index ?? 0;
    add(start, start + m[0].length, {
      key: normaliseKey(label),
      label,
      value: toNumber(m[1]),
      unit: '%',
      display: `${m[1]}%`,
    });
  }

  // 4. Name: 1,240  →  RedisTimeoutError: 1,240 per minute
  for (const m of text.matchAll(new RegExp(String.raw`\b([A-Za-z][A-Za-z_-]{2,24}):\s*(${NUM})`, 'g'))) {
    const start = m.index ?? 0;
    if (countsSomethingElse(text, start + m[0].length)) continue;
    const { unit, end } = unitAfter(text, start + m[0].length);
    add(start, end, {
      key: normaliseKey(m[1]),
      label: m[1],
      value: toNumber(m[2]),
      unit,
      display: formatDisplay(m[2], unit),
    });
  }

  // 5. A number next to an ops noun, either order: "Redis clients drop to 130", "400 in-flight orders",
  //    "500-connection limit", "Queue depth passes 70,000".
  for (const noun of NOUNS) {
    const re = new RegExp(`\\b${noun.replace(' ', '\\s+')}\\b`, 'gi');
    for (const nm of text.matchAll(re)) {
      const nStart = nm.index ?? 0;
      const nEnd = nStart + nm[0].length;
      // "RB-webhooks step 2" names a runbook, not a measurement.
      if (nStart > 0 && text[nStart - 1] === '-') continue;

      const after = text.slice(nEnd, nEnd + NOUN_WINDOW);
      const afterNum = new RegExp(String.raw`^[^.\d]{0,${NOUN_WINDOW}}?(${NUM})`).exec(after);
      const before = text.slice(Math.max(0, nStart - NOUN_WINDOW), nStart);
      const beforeNum = new RegExp(String.raw`(${NUM})[^.\d]{0,${NOUN_WINDOW}}?$`).exec(before);

      let numStart: number;
      let numEnd: number;
      let raw: string;
      if (afterNum) {
        numStart = nEnd + afterNum[0].length - afterNum[1].length;
        numEnd = nEnd + afterNum[0].length;
        raw = afterNum[1];
      } else if (beforeNum) {
        numStart = Math.max(0, nStart - NOUN_WINDOW) + (beforeNum.index ?? 0);
        numEnd = numStart + beforeNum[1].length;
        raw = beforeNum[1];
      } else {
        continue;
      }
      const gap = text.slice(Math.min(nEnd, numEnd), Math.max(nStart, numStart));
      if (/[;:!?]|\b(?:port|step|none|and|or)\b/i.test(gap) || countsSomethingElse(text, numEnd)) continue;

      const { unit, end } = unitAfter(text, numEnd);
      add(Math.min(nStart, numStart), Math.max(nEnd, end), {
        key: normaliseKey(nm[0]),
        label: nm[0],
        value: toNumber(raw),
        unit,
        display: formatDisplay(raw, unit),
      });
    }
  }

  return spans
    .sort((a, b) => a.start - b.start)
    .slice(0, 2)
    .map((s) => s.metric);
}

export interface MetricSeries {
  metric: ClueMetric;
  /** Every value recorded for this metric so far, oldest first. At least one. */
  points: number[];
}

/**
 * Metrics for each log line, with the running series for that metric across the lines before it.
 * `points` has one entry per earlier sighting plus this one, so a sparkline is worth drawing
 * only when `points.length > 1`.
 */
export function metricsForLog(messages: string[]): MetricSeries[][] {
  const seen = new Map<string, number[]>();
  return messages.map((message) =>
    extractMetrics(message).map((metric) => {
      const scale = metric.unit === 's' ? 1000 : 1;
      const series = metric.key + ':' + (metric.unit === 's' ? 'ms' : metric.unit);
      const points = seen.get(series) ?? [];
      points.push(metric.value * scale);
      seen.set(series, points);
      return { metric, points: points.map(n => n / scale) };
    }),
  );
}
