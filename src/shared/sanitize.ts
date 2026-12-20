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
];

export function redactSecrets(input: string): RedactionResult {
  if (!input) return { text: input, redactedCount: 0 };
  let text = input;
  let redactedCount = 0;
  for (const rule of SECRET_RULES) {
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
  if (!input) return { text: input, redactedCount: 0 };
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
  if (!input) return [];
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
        out[k] = walk(v);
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
