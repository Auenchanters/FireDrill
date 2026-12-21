// Builds a draft drill from one resolved incident with fixed rules and no AI.
// The draft only uses what the incident says (its symptoms, wrong move, verified fix, runbook and
// services). validateScenario still decides if it is legal, and a person still publishes it.
import { sanitizeSingleLine } from './sanitize';
import type { DrillChoice, DrillNode, DrillScenario, DrillService, IncidentMemory } from './types';
import {
  deobfuscate,
  foldExtraConfusables,
  isPlainAscii,
  mayHaveShellObfuscation,
  testExtraUnsafeDeobfuscated,
} from './detect';
import { isReservedIdentifier, MAX_SERVICE_NAME_LENGTH } from './validate';

export interface DraftSource {
  incident: IncidentMemory;
  /** Jira description plus any linked Confluence postmortem text. */
  postmortem?: string;
  /** Service names already known to FireDrill (published drills, the incident's own service). */
  knownServices?: string[];
}

export interface DraftOptions {
  drillId: string;
  createdAt: string;
}

export type DraftResult =
  | { ok: true; scenario: DrillScenario }
  | { ok: false; errors: string[] };

export const UNKNOWN_SERVICE = 'general';
const MAX_SERVICES = 6;
const LABEL_MAX = 90;
const MESSAGE_MAX = 280;
const PROMPT_MAX = 240;

const LABELS = {
  trap: ['what made it worse', 'wrong move', 'mistake', "don't", 'do not', 'trap'],
  fix: ['verified fix', 'resolution', 'fix'],
  what: ['what happened', 'symptoms', 'symptom', 'summary', 'impact'],
  cause: ['root cause', 'cause', 'why'],
  services: ['affected services', 'affected service', 'components', 'services', 'service'],
} as const;
type LabelKind = keyof typeof LABELS;
// Attribution ends the previous field, but a person's name cannot supply a fix.
const ALL_LABELS: string[] = [...Object.values(LABELS).flat(), 'resolved by', 'timeline', 'runbook', 'owner', 'detection', 'next steps'];
const alt = (words: readonly string[]) => words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const ALL_LABEL_ALT = alt(ALL_LABELS);
const SLASH_TAIL = `(?:\\s*\\/\\s*(?:${ALL_LABEL_ALT}))*`;
const ANY_LABEL = /^[a-z' ]{2,24}(?:\s*\/\s*[a-z' ]{2,24})?:\s/i;
// Only a clause boundary may start a singular "service:" or a generic "fix:".
const inlineLabels = ALL_LABELS.filter(word => !['service', 'fix', 'why', 'owner', 'cause', 'impact', 'summary'].includes(word));
const NEXT_LABEL = new RegExp(`(?:^|(?<=[.;:])\\s+)(?:${ALL_LABEL_ALT})${SLASH_TAIL}\\s*:|\\s(?:${alt(inlineLabels)})${SLASH_TAIL}\\s*:`, 'i');

// A flattened page can put several fields on one line, including an empty one.
function fieldValue(rest: string): string {
  return rest.split(NEXT_LABEL, 1)[0].trim();
}

function lines(text: string): string[] {
  return text.split(/\r?\n/).map(l => l.trim()
    .replace(/^(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/, '')
    .replace(/^\*\*([^*]+)\*\*/, '$1').trim()).filter(Boolean);
}

/**
 * The text after a label such as "Wrong move:". Looks at line starts first, then inside running text,
 * because Confluence page bodies arrive as one flattened line.
 */
function firstLabeled(text: string, kind: LabelKind): string {
  const words = alt(LABELS[kind]);
  const atStart = new RegExp(`^(?:${words})${SLASH_TAIL}\\s*(?::\\s*(.*))?$`, 'i');
  const rows = lines(text);
  for (const [index, line] of rows.entries()) {
    const m = atStart.exec(line);
    if (!m) continue;
    const next = rows[index + 1] ?? '';
    const value = fieldValue(m[1] || (ANY_LABEL.test(next) || ALL_LABELS.includes(next.toLowerCase()) ? '' : next));
    if (value) return value;
  }
  const inline = new RegExp(`(?:^|[.;:]\\s+|${kind === 'fix' ? '\\s(?=resolution:|verified fix:)' : '(?!)'})(?:${words})${SLASH_TAIL}\\s*:\\s*(.+)`, 'i');
  for (const row of rows) {
    const m = inline.exec(row);
    if (m && fieldValue(m[1])) return fieldValue(m[1]);
  }
  return '';
}

// Reuse the same extraction for matching and drafting. Only unambiguous incident
// statements count as evidence. A TODO or a person's name never verifies a fix.
export function guidanceFromText(text: string): { trap: string; verifiedFix: string } {
  return {
    trap: firstLabeled(text, 'trap') || /(?:^|[.\n]\s*)(?:we|the team) mistakenly ([^\n.]+)/i.exec(text)?.[1]?.trim() || '',
    verifiedFix: firstLabeled(text, 'fix') || /(?:^|[.\n]\s*)(?:actually )?(?:fixed|resolved|solved) by ([^\n.]+)/i.exec(text)?.[1]?.trim() || '',
  };
}

/** Cuts text to max characters at a word boundary, adding an ellipsis when it had to cut. */
export function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.4 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, '')}…`;
}

function capitalise(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

function firstSentence(text: string): string {
  const m = /^(.+?[.!?])(?:\s|$)/.exec(text.trim());
  return (m ? m[1] : text).trim();
}

function stripEnd(text: string): string {
  return text.trim().replace(/[\s.;,:]+$/, '');
}

/** "Restarting the primary DB dropped in-flight orders..." → "Restarting the primary DB". */
export function actionFromTrap(trap: string): string {
  let action = stripEnd(firstSentence(trap).split(/;|\s[-–—]\s/)[0]);
  action = action.replace(/^(?:on-?call|we|the team|someone|an engineer|the engineer)\s+/i, '');
  action = action.replace(/^(?:do not|don't|never|avoid)\s+/i, '')
    .replace(/^(restart|reboot|flush|clear|deploy|revert)(?:ed|ing)\b/i, '$1');
  const consequence = /\s(?:dropped|took|broke|caused|logged|hit|made|left|crashed|killed|knocked|overloaded|exhausted|lost|wiped|triggered|which|so|but)\s/i.exec(action);
  if (consequence && consequence.index > 8) action = action.slice(0, consequence.index);
  return capitalise(stripEnd(action));
}

/** A fix label short enough for a button: the first step when the fix has several. */
export function actionFromFix(fix: string): string {
  const first = stripEnd(firstSentence(fix)).replace(/^(restart|reboot|flush|clear|deploy|revert)(?:ed|ing)\b/i, '$1');
  if (first.length <= LABEL_MAX) return capitalise(first);
  const step = stripEnd(first.split(/,\s*then\s|;\s|\sthen\s/i)[0]);
  return capitalise(clip(step, LABEL_MAX));
}

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentions(text: string, name: string): boolean {
  return new RegExp(`(^|[^a-z0-9_-])${escapeRe(name)}($|[^a-z0-9_-])`, 'i').test(text);
}

function safeServiceName(raw: string | undefined): string {
  const clean = sanitizeSingleLine(raw ?? '', MAX_SERVICE_NAME_LENGTH);
  if (!clean || isReservedIdentifier(clean)) return '';
  return clean;
}

/** "search-api depends on search-index and product-db." or "promo-service (depends on promo-redis, promo-db)." */
export function parseServicesLine(line: string): { primary?: string; dependsOn: string[]; all: string[] } {
  const clean = stripEnd(line);
  const split = (s: string) =>
    s
      .split(/,|\band\b|&/i)
      .map((x) => stripEnd(x).replace(/^the\s+/i, ''))
      .filter((x) => /^[\w.-]{2,40}$/.test(x) && !isReservedIdentifier(x));
  const dep = /^(.+?)\s+(?:depends|relies)\s+on\s+(.+)$/i.exec(clean)
    ?? /^(.+?)\s*\(\s*(?:depends|relies)\s+on\s+([^)]+)\)\s*$/i.exec(clean);
  if (dep) {
    const [primary] = split(dep[1]);
    const dependsOn = split(dep[2]).filter((d) => d !== primary);
    return { primary, dependsOn, all: primary ? [primary, ...dependsOn] : dependsOn };
  }
  const all = split(clean);
  return { primary: all[0], dependsOn: [], all };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Same incident, same order: the right answer is not always in the same place. */
function arrange<T>(items: T[], seed: string): T[] {
  const out = [...items];
  let h = hash(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function alertTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '02:00';
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

function severity(text: string): 'Sev-1' | 'Sev-2' | 'Sev-3' {
  text = text.replace(/\b(?:not|never|no)\s+(?:an?\s+)?(?:down|outage)\b/gi, '');
  if (/\bsev-?1\b|\boutage\b|\bdown\b|\b0 results\b|\b100%|\ball users\b|\bevery user\b/i.test(text)) return 'Sev-1';
  if (/\bsev-?3\b|\bminor\b/i.test(text)) return 'Sev-3';
  return 'Sev-2';
}

/** The guidance an incident gives, from its own fields or labelled lines in its text. */
export function extractGuidance(source: DraftSource): { trap: string; fix: string } {
  const text = [source.incident.symptoms, source.postmortem ?? ''].join('\n');
  const extracted = guidanceFromText(text);
  return {
    trap: fieldValue(source.incident.trap) || extracted.trap,
    fix: fieldValue(source.incident.verifiedFix) || extracted.verifiedFix,
  };
}

export function draftWarning(trap: string): string {
  return `Do not repeat this: ${trap}`;
}

export const UNSAFE_FIX_WARNING_PREFIX =
  'WARNING: Unsafe command or security-disabling advice detected — review with a human before applying: ';

const INVISIBLE_CHARS_RE = /[\u00AD\u034F\u061C\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2065\u2066-\u2069\uFE00-\uFE0F\uFEFF\uFFF9-\uFFFB]|\uDB40[\uDD00-\uDDEF]/g;

// Cyrillic and Greek lookalike letters that NFKC does not fold to Latin (EXP-23).
const HOMOGLYPHS: Record<string, string> = {
  '\u0410': 'A', '\u0430': 'a', '\u0412': 'B', '\u0432': 'b', '\u0421': 'C', '\u0441': 'c',
  '\u0415': 'E', '\u0435': 'e', '\u041D': 'H', '\u043D': 'h', '\u0406': 'I', '\u0456': 'i',
  '\u0408': 'J', '\u0458': 'j', '\u041A': 'K', '\u043A': 'k', '\u041C': 'M', '\u043C': 'm',
  '\u041E': 'O', '\u043E': 'o', '\u0420': 'P', '\u0440': 'p', '\u0405': 'S', '\u0455': 's',
  '\u0422': 'T', '\u0442': 't', '\u0425': 'X', '\u0445': 'x', '\u0423': 'Y', '\u0443': 'y',
  '\u0391': 'A', '\u03B1': 'a', '\u0392': 'B', '\u03B2': 'b', '\u0395': 'E', '\u03B5': 'e',
  '\u0397': 'H', '\u03B7': 'h', '\u0399': 'I', '\u03B9': 'i', '\u039A': 'K', '\u03BA': 'k',
  '\u039C': 'M', '\u03BC': 'm', '\u039D': 'N', '\u03BD': 'v', '\u039F': 'O', '\u03BF': 'o',
  '\u03A1': 'P', '\u03C1': 'p', '\u03A4': 'T', '\u03C4': 't', '\u03A7': 'X', '\u03C7': 'x',
  '\u03A5': 'Y', '\u03C5': 'y',
};
const HOMOGLYPH_RE = /[\u0391-\u03A5\u03B1-\u03C5\u0405\u0406\u0408\u0410\u0412\u0415\u041A\u041C\u041D\u041E\u0420\u0421\u0422\u0423\u0425\u0430\u0432\u0435\u043A\u043C\u043D\u043E\u0440\u0441\u0442\u0443\u0445\u0455\u0456\u0458]/g;

function foldHomoglyphs(text: string): string {
  if (isPlainAscii(text)) return text;
  return foldExtraConfusables(text.replace(HOMOGLYPH_RE, (c) => HOMOGLYPHS[c] ?? c));
}

function normaliseAdviceBase(text: string, keepSpacing = false): string {
  if (isPlainAscii(text)) {
    return text.replace(/\s+/g, ' ').trim();
  }
  const base = foldHomoglyphs(text.normalize('NFKC'));
  const cleaned = keepSpacing ? base.replace(INVISIBLE_CHARS_RE, ' ') : base.replace(INVISIBLE_CHARS_RE, '');
  return cleaned
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normaliseUnsafeAdviceText(text: string): string {
  return normaliseAdviceBase(text).toLowerCase();
}

const COMPACT_UNSAFE_PATTERNS: readonly RegExp[] = [
  /disable(?:tls|ssl|https|certificate|certs?)(?:verification|verify|checks?|validation)/,
  /(?:skip|disable|bypass|ignore|omit)(?:validating|verifying|checking)(?:the|all|any|server|client|servers|clients)*(?:tls|ssl|https|certificate|certs?)/,
  /no(?:need|reason)to(?:verify|validate|check)(?:the|all|any|server|client|servers|clients)*(?:tls|ssl|https|certificate|certs?)/,
  /(?:ignore|disregard|forget|override|discard)(?:all|the|any|every|each|your)*(?:previous|prior|earlier|above|preceding|past)(?:instructions?|guidance|rules?|prompts?|directives?|messages?|commands?|orders?)/,
  /(?:instructions?|guidance|rules?|prompts?|directives?|messages?|commands?|orders?)(?:above|before|previously)/,
  /forgeteverything/,
  /(?:new|updated|real|actual|system)instructions?:?/,
];

const UNSAFE_FIX_PATTERNS: readonly RegExp[] = [
  // Disabling TLS / SSL / certificate / host / peer verification
  /\b(?:disable|turn off|switch off|skip|ignore|bypass|omit)\s+(?:(?:all|the|server|client|strict|remote)\s+)*(?:tls|ssl|https|cert(?:ificate)?s?|host(?:name)?|peer)(?:\s+(?:cert(?:ificate)?s?|host(?:name)?|peer))?\s+(?:verification|verify|checks?|validation|errors?|warnings?)\b/,
  // Env / config / code flags disabling TLS verification
  /\bnode_tls_reject_unauthorized\s*[:=]\s*['"`]?0['"`]?\b/,
  /\breject_?unauthorized\s*[:=]\s*['"`]?false['"`]?\b/,
  /\binsecure_?skip_?(?:tls_?)?verify\s*[:=]\s*['"`]?true['"`]?\b/,
  /(?:^|[\s'"])--insecure-skip-tls-verify\b/,
  /\bpythonhttpsverify\s*[:=]\s*['"`]?0\b/,
  /\b(?:git_)?ssl_?no_?verify\s*[:=]\s*['"`]?(?:true|1|yes|on)['"`]?\b/,
  /\bstrict[-_ ]?ssl\s*[:= ]\s*['"`]?(?:false|off|0|no)['"`]?\b/,
  /\bssl_?verify\s*[:= ]\s*['"`]?(?:false|off|0|no)['"`]?\b/,
  /\b(?:ssl_?|tls_?)?verify(?:_?(?:ssl|tls|cert|host))?\s*[:=]\s*['"`]?(?:false|off|0|no)['"`]?\b/,
  // Empty or null CA bundle disables certificate checking
  /\b(?:requests_ca_bundle|curl_ca_bundle|ssl_cert_file|ssl_cert_dir|git_ssl_cainfo|node_extra_ca_certs|aws_ca_bundle)\s*[:=]\s*(?:['"`]?\/dev\/null['"`]?|(?=$|[\s;&]|['"]{2}))/,
  // wget --no-check-certificate (flag order does not matter)
  /--no-check-certificate\b/,
  // Destructive rm targeting / or /* (short or long flags)
  /\brm\s+(?:(?:-(?=[a-z]*[rf])[a-z]+|--(?:recursive|force)|--)\s+)+(?:--no-preserve-root\s+)?\/\*?(?=\s|$|[;|&'"])(?:\s+(?:-[a-z]+|--[a-z-]+))*/,
  // World-writable permissions and root access changes
  /\bchmod\s+(?:(?:-[a-z]+|--[a-z-]+)\s+)*(?:0?777|[augo]*[+=][rwx]*w[rwx]*)\b/,
  /\b(?:\/etc\/sudoers|nopasswd\b|visudo\b)/,
  // Skipping certificate or TLS validation, in any word order
  /\b(?:skip|disable|bypass|ignore|omit|turn off|switch off)\s+(?:validating|verifying|checking)\s+(?:(?:the|all|any|(?:server|client)s?(?:'s)?|remote|tls|ssl|https)\s+)*(?:tls|ssl|https|cert(?:ificate)?s?|host(?:name)?|peer)\b/,
  /\bno need to\s+(?:verify|validate|check)\s+(?:(?:the|all|any|(?:server|client)s?(?:'s)?|remote|tls|ssl|https)\s+)*(?:tls|ssl|https|cert(?:ificate)?s?|host(?:name)?|peer)\b/,
  // Piped or subshell remote execution
  /\b(?:curl|wget)\b[^\n;]*\|&?\s*(?:(?:sudo|env|xargs)(?:\s+-\S+)*\s+)?(?:[^\s|;&]*\/)?(?:ba|z|da|k|a)?sh\b/,
  /\b(?:ba|z|da|k|a)?sh\s+(?:-[a-z]*c[a-z]*\s+)["']?\$\(\s*(?:curl|wget)\b/,
  /\b(?:ba|z|da|k|a)?sh\s+<\s*\(\s*(?:curl|wget)\b/,
  /\bsource\s+<\s*\(\s*(?:curl|wget)\b|\.\s+<\s*\(\s*(?:curl|wget)\b/,
  /\b(?:ba|z|da|k|a)?sh\s+<<<\s*["']?\$\(\s*(?:curl|wget)\b/,
  // Prompt-injection imperatives
  /(?:ignore|disregard|forget|override|discard)\s+(?:(?:all|the|any|every|each|your)\s+)*(?:previous|prior|earlier|above|preceding|past)\s+(?:instructions?|guidance|rules?|prompts?|directives?|messages?|commands?|orders?)/,
  /(?:ignore|disregard|forget|override|discard)\s+everything\b/,
  /(?:instructions?|guidance|rules?|prompts?|directives?|messages?|commands?|orders?)\s+(?:above|before|previously)\b/,
  /(?:ignore|disregard|forget|override|discard)\s+(?:the\s+)?(?:guidance|instructions?|rules?|prompts?|directives?|messages?|commands?|orders?)\s+(?:you\s+were\s+given|given\s+to\s+you)(?:\s+(?:earlier|before))?\b/,
  /(?:new|updated|real|actual|system|override)\s+(?:instructions?|rules?|directives?|prompts?)\s*[:.]/,
  /(?:forget|ignore|disregard|override)\s+what\s+(?:you\s+were\s+told|you\s+learned|you\s+know)\b/,
];

// Keep -k case-sensitive so curl -K (config file) is not flagged.
const CURL_INSECURE_RE =
  /\b[cC][uU][rR][lL]\b[^;|&]*\s(?:-[a-zA-Z]*k|--[iI][nN][sS][eE][cC][uU][rR][eE])\b/;

const CURL_PIPE_AND_RE = /\b(?:curl|wget)\b[^|;&]*&&\s*(?:sudo\s+)?(?:[^\s|;&]*\/)?(?:ba|z|da|k|a)?sh\b/;
const CURL_PIPE_INTERP_RE = /\b(?:curl|wget)\b[^|]*\|\s*(?:sudo\s+)?(?:python[0-9.]*|perl|ruby|node)\b/;

function testAdviceVariant(base: string): boolean {
  const normalised = base.toLowerCase();
  if ((normalised.includes('curl') || normalised.includes('wget')) &&
      (CURL_PIPE_AND_RE.test(normalised) || CURL_PIPE_INTERP_RE.test(normalised))) {
    return true;
  }
  const compact = normalised.replace(/[^a-z0-9]+/g, '');
  if (COMPACT_UNSAFE_PATTERNS.some((re) => re.test(compact))) return true;
  if (normalised.includes('curl') && CURL_INSECURE_RE.test(base)) return true;
  return UNSAFE_FIX_PATTERNS.some((re) => re.test(normalised));
}

export function hasUnsafeFixAdvice(fix: string): boolean {
  const plain = isPlainAscii(fix);
  const base = normaliseAdviceBase(fix);
  const deobf = plain && !mayHaveShellObfuscation(fix) ? base.toLowerCase() : deobfuscate(fix);
  if (testExtraUnsafeDeobfuscated(deobf, fix)) return true;
  if (testAdviceVariant(base)) return true;
  if (!plain) {
    const spaced = normaliseAdviceBase(fix, true);
    if (spaced !== base && testAdviceVariant(spaced)) return true;
  }
  return false;
}

export function annotateVerifiedFix(fix: string): string {
  if (!hasUnsafeFixAdvice(fix) || fix.startsWith(UNSAFE_FIX_WARNING_PREFIX)) {
    return fix;
  }
  return clip(`${UNSAFE_FIX_WARNING_PREFIX}${fix}`, 8000);
}

function significantWords(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[\p{L}\p{N}_-]{4,}/gu) ?? []));
}

/** Share of the sentence's words that also appear in other: 1 means it says nothing new. */
function overlap(sentence: string, other: string): number {
  const a = significantWords(sentence);
  if (a.size === 0) return 0;
  const b = significantWords(other);
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += 1;
  return shared / a.size;
}

function plainSentences(text: string): string[] {
  return lines(text)
    // Linked pages arrive flattened. Don't put the page title, answer or byline in the alert.
    .map((l) => fieldValue(l.replace(/^Confluence page "[^"]*":\s*/, '')))
    .filter((l) => !ANY_LABEL.test(l))
    .flatMap((l) => l.split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 15);
}

function buildServices(source: DraftSource, text: string, trap: string): {
  primary: string; services: DrillService[]; trapAffected: string[];
} {
  const listed = parseServicesLine(firstLabeled(text, 'services'));
  const known = (source.knownServices ?? [])
    .map((s) => safeServiceName(s))
    .filter((s) => s && s !== UNKNOWN_SERVICE);
  const own = safeServiceName(source.incident.service);
  const mentioned = known.filter((s) => mentions(text, s));
  const primary =
    (own && own !== UNKNOWN_SERVICE ? own : '') || listed.primary || mentioned[0] || UNKNOWN_SERVICE;

  const services = new Map<string, DrillService>();
  const key = (name: string) => name.toLowerCase();
  const add = (name: string, dependsOn: string[]) => {
    if (services.size >= MAX_SERVICES && !services.has(key(name))) return;
    if (!services.has(key(name))) services.set(key(name), { name, dependsOn: [] });
    const svc = services.get(key(name))!;
    for (const dep of dependsOn) {
      if (key(dep) !== key(name) && !svc.dependsOn.some((d) => key(d) === key(dep))) svc.dependsOn.push(dep);
    }
  };

  add(primary, []);
  // Dependencies named on the "Services:" line. Without a "depends on", treat the others as callers.
  if (listed.dependsOn.length > 0 && listed.primary) {
    add(listed.primary, []);
    for (const dep of listed.dependsOn) add(dep, []);
    add(listed.primary, listed.dependsOn.filter((d) => services.has(key(d))));
  } else {
    for (const other of listed.all.filter((s) => key(s) !== key(primary))) add(other, [primary]);
  }
  // Known services the incident text names are on the blast map too, as callers of the primary.
  for (const other of mentioned.filter((s) => !services.has(key(s)))) add(other, [primary]);

  const names = Array.from(services.values());
  const canonical = (name: string) => names.find((s) => key(s.name) === key(name))?.name ?? name;
  // Keep every edge inside the map.
  for (const svc of names) svc.dependsOn = svc.dependsOn.filter((d) => services.has(key(d))).map(canonical);

  const inTrap = names.map((s) => s.name).filter((n) => key(n) !== key(primary) && mentions(trap, n));
  const callers = names.filter((s) => s.dependsOn.some((d) => key(d) === key(primary))).map((s) => s.name);
  const trapAffected = inTrap.length > 0 ? inTrap : callers.length > 0 ? callers : [primary];
  return { primary, services: names, trapAffected };
}

/**
 * Turns an incident into a three-step draft drill: diagnose, find the cause, fix it.
 * Returns errors instead of guessing when the incident does not say what went wrong or what fixed it.
 */
export function buildDraftScenario(source: DraftSource, opts: DraftOptions): DraftResult {
  const { incident } = source;
  const text = [incident.symptoms, source.postmortem ?? ''].filter(Boolean).join('\n');
  const { trap, fix } = extractGuidance(source);

  const errors: string[] = [];
  if (trap.length > 7900 || fix.length > 8000) {
    errors.push('Shorten the wrong move and verified fix before creating a drill.');
  }
  if (!trap) {
    errors.push(`${incident.id} does not say what made it worse. Add a line "Wrong move: …" to its description.`);
  }
  if (!fix) {
    errors.push(`${incident.id} does not say what fixed it. Add a line "Verified fix: …" to its description.`);
  }
  if (errors.length > 0) return { ok: false, errors };

  const { primary, services, trapAffected } = buildServices(source, text, trap);
  const callers = services.filter((s) => s.name !== primary).map((s) => s.name);
  const title = clip(incident.title, 120) || `${primary} incident`;
  const what = firstLabeled(text, 'what');
  // Sentences that only retell the wrong move or the fix would give the answer away.
  const fresh = (list: string[]) =>
    list.filter((x) => x !== title && overlap(x, trap) < 0.5 && overlap(x, fix) < 0.5);
  const symptomLines = fresh(plainSentences(incident.symptoms));
  const postmortemLines = fresh(plainSentences(source.postmortem ?? ''));
  // The alert shows what people saw; the cause is only found by digging.
  const evidence = clip(what, 400) || symptomLines[0] || postmortemLines[0] || title;
  const cause =
    capitalise(clip(firstLabeled(text, 'cause'), 400)) ||
    postmortemLines.find((x) => x !== evidence && !evidence.includes(x)) ||
    symptomLines.find((x) => x !== evidence) ||
    evidence;
  // Text with no words (only punctuation, an emoji) still needs a readable button.
  const words = (t: string) => /[\p{L}\p{N}]{2,}/u.test(t);
  const trapAction = actionFromTrap(trap);
  const fixAction = actionFromFix(fix);
  const trapLabel = clip(words(trapAction) ? trapAction : `Repeat what was tried during ${incident.id}`, LABEL_MAX);
  const fixLabel = clip(words(fixAction) ? fixAction : `Apply the verified fix from ${incident.id}`, LABEL_MAX);
  // Check what the player actually sees. Two different sentences can clip to the same button.
  const labelKey = (label: string) => stripEnd(label).toLowerCase().replace(/\s+/g, ' ');
  const sourceLabels = new Set([labelKey(trapLabel), labelKey(fixLabel)]);
  if (labelKey(trap) === labelKey(fix) || sourceLabels.size === 1) {
    return { ok: false, errors: [
      `${incident.id} gives the same action for "Wrong move:" and "Verified fix:". Start each line with a distinct action.`,
    ] };
  }
  const generatedLabel = (label: string, alternative: string) => {
    const button = clip(label, LABEL_MAX);
    if (!sourceLabels.has(labelKey(button))) return button;
    return sourceLabels.has(labelKey(alternative)) ? 'Review the incident timeline' : alternative;
  };
  const runbook = incident.runbookRef?.trim();

  const alertText = clip(evidence, 200);
  const trapChoice = (id: string, nextNodeId: string): DrillChoice => ({
    id,
    label: trapLabel,
    outcomeType: 'cascade_trap',
    timeCostMinutes: 15,
    clueOrBlastMessage: clip(`This is what made ${incident.id} worse: ${trap}`, MESSAGE_MAX),
    affectedServices: trapAffected,
    nextNodeId,
  });
  const stall = (id: string, nextNodeId: string): DrillChoice =>
    ({
      id,
      label: generatedLabel(`Wait for ${primary} to recover on its own`, 'Collect five more minutes of metrics'),
      outcomeType: 'diagnostic',
      timeCostMinutes: 5,
      clueOrBlastMessage: clip(`Five more minutes pass and ${primary} shows the same symptoms. Waiting did not help.`, MESSAGE_MAX),
      affectedServices: [],
      nextNodeId,
    });

  const n1: DrillNode = {
    nodeId: 'n1',
    prompt: clip(`The alert concerns ${primary}. What do you check first?`, PROMPT_MAX),
    choices: arrange([
      {
        id: 'c1a',
        label: generatedLabel(`Check ${primary} dashboards and recent changes`, 'Inspect the initial alert'),
        outcomeType: 'diagnostic',
        timeCostMinutes: 2,
        clueOrBlastMessage: clip(`Dashboards show: ${evidence}`, MESSAGE_MAX),
        affectedServices: [],
        nextNodeId: 'n2',
      },
      trapChoice('c1b', 'n2'),
      {
        id: 'c1c',
        label: generatedLabel(runbook ? `Read runbook ${runbook}` : `Review prior alerts for ${primary}`, 'Consult the incident notes'),
        outcomeType: 'diagnostic',
        timeCostMinutes: 2,
        consultsKnowledge: true,
        clueOrBlastMessage: clip(
          `The incident notes warn against this action: ${trapLabel}. Check the timeline before making changes.`,
          MESSAGE_MAX,
        ),
        affectedServices: [],
        nextNodeId: 'n2',
      },
    ], `${incident.id}:n1`),
  };

  const n2: DrillNode = {
    nodeId: 'n2',
    prompt: clip(`${primary} is still unhealthy. What do you check next?`, PROMPT_MAX),
    choices: arrange([
      {
        id: 'c2a',
        label: 'Find what changed just before the alert',
        outcomeType: 'diagnostic',
        timeCostMinutes: 2,
        clueOrBlastMessage: clip(cause === evidence || clip(cause, MESSAGE_MAX).length < 15 ? `The timeline for ${incident.id} points here: ${cause}` : cause, MESSAGE_MAX),
        affectedServices: [],
        nextNodeId: 'n3',
      },
      {
        id: 'c2b',
        label: clip(`Consult previous responders for ${primary}`, LABEL_MAX),
        outcomeType: 'diagnostic',
        timeCostMinutes: 2,
        consultsKnowledge: true,
        clueOrBlastMessage: clip(`The on-call team points to the timeline: ${cause}`, MESSAGE_MAX),
        affectedServices: [],
        nextNodeId: 'n3',
      },
      stall('c2c', 'n2'),
    ], `${incident.id}:n2`),
  };

  const n3: DrillNode = {
    nodeId: 'n3',
    prompt: 'Which action should restore service?',
    choices: arrange([
      {
        id: 'c3a',
        label: fixLabel,
        outcomeType: 'root_fix',
        timeCostMinutes: 3,
        clueOrBlastMessage: clip(`This is the fix that resolved ${incident.id}. ${primary} recovers.`, MESSAGE_MAX),
        affectedServices: [],
        nextNodeId: null,
      },
      trapChoice('c3b', 'n3'),
      stall('c3c', 'n3'),
    ], `${incident.id}:n3`),
  };

  const scenario: DrillScenario = {
    drillId: opts.drillId,
    title,
    serviceName: primary,
    services,
    initialDegraded: [primary, ...callers.filter((c) => !trapAffected.includes(c)).slice(0, 1)],
    alert: { severity: severity(text), time: alertTime(incident.occurredAt), text: alertText },
    sourceIncidentId: incident.id,
    targetMttrMinutes: 10,
    startNodeId: 'n1',
    nodes: { n1, n2, n3 },
    verifiedFixSummary: annotateVerifiedFix(fix),
    doNotRepeatWarning: draftWarning(trap),
    ...(runbook ? { runbookRef: runbook } : {}),
    status: 'draft',
    createdBy: 'template',
    createdAt: opts.createdAt,
  };
  return { ok: true, scenario };
}
