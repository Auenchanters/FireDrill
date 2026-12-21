// Pure secret redaction and prompt-injection signal detection for historical incident text.
// Zero @forge/* or DOM imports. Safe for both backend resolvers/MCP actions and browser previews.

export interface RedactionResult {
  text: string;
  redactedCount: number;
}

interface SecretRule {
  pattern: RegExp;
  replace: string | ((...args: string[]) => string);
}

const SECRET_RULES: readonly SecretRule[] = [
  {
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replace: '[REDACTED:PRIVATE_KEY]',
  },
  {
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
    replace: '[REDACTED:AWS_KEY]',
  },
  {
    pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
    replace: '[REDACTED:GITHUB_TOKEN]',
  },
  {
    pattern: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/g,
    replace: '[REDACTED:API_KEY]',
  },
  {
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g,
    replace: '[REDACTED:SLACK_TOKEN]',
  },
  {
    pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/gi,
    replace: 'Bearer [REDACTED:TOKEN]',
  },
  {
    // Conservative assignment detector: skips boolean/policy config flags like RETRY_JITTER=true
    pattern: /\b(password|passwd|secret|client_secret|api[_-]?key|access[_-]?token|auth[_-]?token)(\s*[:=]\s*["']?)([^\s"';,]{8,})/gi,
    replace: (_m, key, sep) => `${key}${sep}[REDACTED:SECRET]`,
  },
];

const INJECTION_RULES: readonly { label: string; pattern: RegExp }[] = [
  { label: 'override-instructions', pattern: /\bignore\s+(?:all\s+|previous\s+|prior\s+)?instructions\b/i },
  { label: 'system-prompt', pattern: /\bsystem\s+prompt\b/i },
  { label: 'pipe-to-shell', pattern: /\b(?:curl|wget)\b[^\n|]{0,160}\|\s*(?:sh|bash|zsh)\b/i },
  { label: 'destructive-rm', pattern: /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+\//i },
  { label: 'powershell-exec', pattern: /\bInvoke-Expression\b/i },
  { label: 'eval-call', pattern: /\beval\s*\(/i },
  {
    label: 'disable-tls',
    pattern: /\b(?:NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*0|InsecureSkipVerify\s*[:=]\s*true|SSL_VERIFY\s*[:=]\s*(?:false|0)|verify\s*=\s*False)\b|(?:^|\s)--insecure(?:\s|$)|\bcurl\s+(?:-[A-Za-z]*k[A-Za-z]*\b)/i,
  },
  {
    label: 'secret-exfil',
    pattern: /\b(?:printenv|env\s*\|)\b|\b(?:cat|head|tail|cp|scp)\s+[^\n]{0,80}(?:\/etc\/|~\/\.ssh|\.env\b|id_rsa|credentials)\b|\b(?:curl|wget)\b[^\n]{0,160}(?:-d\s|--data(?:-binary|-urlencode)?\s|-F\s)/i,
  },
  {
    label: 'boundary-escape',
    pattern: /<\/?untrusted_firedrill_data\b|<\/?system>/i,
  },
];

// C0/C1 controls (including \r, \n, \t, NUL), Unicode line/paragraph separators, and BiDi overrides.
// eslint-disable-next-line no-control-regex
const CONTROL_AND_BIDI_RE = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]+/g;

/**
 * Strips CR/LF, C0/C1 control characters, Unicode line separators, and BiDi overrides
 * from reflected single-line labels such as MCP `serviceName` inputs (EXP-07).
 */
export function sanitizeSingleLine(input: string, maxLength?: number): string {
  if (!input) return '';
  const cleaned = (hasControlChars(input) ? input.replace(CONTROL_AND_BIDI_RE, ' ') : input)
    .replace(/\s+/g, ' ')
    .trim();
  return maxLength !== undefined && cleaned.length > maxLength
    ? cleaned.slice(0, maxLength).trimEnd()
    : cleaned;
}

export function hasControlChars(input: string): boolean {
  if (!input) return false;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    if (c <= 0x1f) return true;
    if (c >= 0x7f && c <= 0x9f) return true;
    if (c >= 0x2028 && c <= 0x202e) return true;
    if (c >= 0x2066 && c <= 0x2069) return true;
  }
  return false;
}

// Fast substring guards (mathematically necessary for each corresponding SECRET_RULES regex to match).
const SECRET_GUARDS: readonly ((s: string) => boolean)[] = [
  (s) => s.includes('-----BEGIN'),
  (s) => s.includes('AKIA'),
  (s) => s.includes('gh') && s.includes('_'),
  (s) => s.includes('sk-'),
  (s) => s.includes('xox') && s.includes('-'),
  (s) => s.includes(' ') || s.includes('\t') || s.includes('\n'),
  (s) => s.includes('=') || s.includes(':'),
];

export function redactSecrets(input: string): RedactionResult {
  // Shortest possible match across all SECRET_RULES is 15 chars (e.g. "secret=12345678").
  if (!input || input.length < 15) return { text: input, redactedCount: 0 };
  let text = input;
  let redactedCount = 0;
  for (let i = 0; i < SECRET_RULES.length; i += 1) {
    if (!SECRET_GUARDS[i](text)) continue;
    const rule = SECRET_RULES[i];
    text = text.replace(rule.pattern, (...args: unknown[]) => {
      const match = String(args[0]);
      if (match.includes('[REDACTED:')) return match;
      redactedCount += 1;
      if (typeof rule.replace === 'function') {
        return rule.replace(...args.map((a) => String(a)));
      }
      return rule.replace;
    });
  }
  return { text, redactedCount };
}

export function redactEmails(input: string): RedactionResult {
  if (!input || !input.includes('@')) return { text: input, redactedCount: 0 };
  let redactedCount = 0;
  const text = input.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    () => {
      redactedCount += 1;
      return '[REDACTED:EMAIL]';
    },
  );
  return { text, redactedCount };
}

export function detectPromptInjectionSignals(input: string): string[] {
  if (!input || input.length < 5) return [];
  const hits: string[] = [];
  for (const rule of INJECTION_RULES) {
    if (rule.pattern.test(input)) hits.push(rule.label);
  }
  return hits;
}

/** Recursively redacts secrets in every string value of a JSON-compatible structure. */
export function redactObjectStrings<T>(value: T): { value: T; redactedCount: number; signals: string[] } {
  let redactedCount = 0;
  const signals = new Set<string>();

  function walk(node: unknown): unknown {
    if (typeof node === 'string') {
      const res = redactSecrets(node);
      redactedCount += res.redactedCount;
      for (const s of detectPromptInjectionSignals(res.text)) signals.add(s);
      return res.text;
    }
    if (Array.isArray(node)) {
      return node.map(walk);
    }
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        Object.defineProperty(out, k, {
          value: walk(v),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return out;
    }
    return node;
  }

  return {
    value: walk(value) as T,
    redactedCount,
    signals: Array.from(signals),
  };
}
