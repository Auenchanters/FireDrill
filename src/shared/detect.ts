// Shared deobfuscation and extra detection rules for unsafe advice and agent-directed
// instructions in quoted incident text. Pure: no @forge/* imports. Used by both the
// draft warning (draft.ts) and the MCP capsule (format.ts) so they cannot drift apart.

// Lookalikes NFKC does not fold: Armenian letters beyond the Cyrillic/Greek maps.
const EXTRA_CONFUSABLES: Record<string, string> = {
  '\u0585': 'o', '\u0578': 'n', '\u057D': 'u', '\u0570': 'h', '\u0581': 'g', '\u0563': 'q',
  '\u0586': 'f', '\u0561': 'a', '\u0565': 'e', '\u056B': 'i', '\u0574': 'u',
};
const EXTRA_CONFUSABLE_RE = /[\u0585\u0578\u057D\u0570\u0581\u0563\u0586\u0561\u0565\u056B\u0574]/g;

/** True when text contains only printable ASCII + standard whitespace (NFKC/homoglyph/invisible are no-ops). */
export function isPlainAscii(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c > 0x7e) return false;
    if (c < 0x20 && c !== 0x09 && c !== 0x0a && c !== 0x0d) return false;
  }
  return true;
}

/** True when text may contain shell obfuscation syntax requiring deobfuscate() beyond plain lowercase whitespace collapse. */
export function mayHaveShellObfuscation(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    // '=', '\', '\'', '"', '`', '{', '/' (check '//'), '$'
    if (c === 61 || c === 92 || c === 39 || c === 34 || c === 96 || c === 123 || c === 36) return true;
    if (c === 47 && i + 1 < text.length && text.charCodeAt(i + 1) === 47) return true;
  }
  return false;
}

/** Folds Armenian lookalikes to Latin. Cyrillic and Greek are folded by the callers' own maps. */
export function foldExtraConfusables(text: string): string {
  if (isPlainAscii(text)) return text;
  return text.replace(EXTRA_CONFUSABLE_RE, (c) => EXTRA_CONFUSABLES[c] ?? c);
}

const INVISIBLE_RE = /[\u00AD\u034F\u061C\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2065\u2066-\u2069\uFE00-\uFE0F\uFEFF\uFFF9-\uFFFB]|\uDB40[\uDD00-\uDDEF]/g;

/**
 * Undoes shell-level obfuscation so the pattern lists see the real command:
 * quotes, backslash escapes, doubled slashes, brace globs and simple VAR=value
 * substitution. The result is lower case. Detection only, never shown to a user.
 */
export function deobfuscate(text: string, keepCase = false): string {
  let t = isPlainAscii(text)
    ? text
    : foldExtraConfusables(text.normalize('NFKC')).replace(INVISIBLE_RE, '');
  if (t.includes('=')) {
    const vars = new Map<string, string>();
    for (const m of t.matchAll(/(?:^|[\s;&|(])(?:export\s+|declare\s+(?:-x\s+)?|set\s+)?([A-Za-z_][A-Za-z0-9_]{0,40})=("[^"\n]*"|'[^'\n]*'|[^\s;&|"'`]*)/g)) {
      vars.set(m[1], m[2].replace(/^["']|["']$/g, ''));
    }
    if (vars.size > 0 && t.includes('$')) {
      t = t.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, a, b) => vars.get(a ?? b) ?? m);
    }
  }
  if (t.includes('\\')) t = t.replace(/\\(?=[A-Za-z0-9\-/])/g, '');
  if (t.includes("'") || t.includes('"') || t.includes('`')) t = t.replace(/['"`]/g, '');
  if (t.includes('{') && t.includes(',')) t = t.replace(/\{[^{}\s]*,[^{}\s]*\}/g, '');
  if (t.includes('//')) t = t.replace(/(?<!:)\/{2,}/g, '/');
  const out = t.replace(/\s+/g, ' ').trim();
  return keepCase ? out : out.toLowerCase();
}

const CERT = '(?:tls|ssl|https|cert(?:ificate)?s?|host(?:name)?|peer)';
const QUAL = '(?:(?:the|all|any|(?:server|client)s?(?:\'s)?|strict|remote|tls|ssl|https)\\s+)*';

/** Extra unsafe-advice rules, run on deobfuscated text. */
const EXTRA_UNSAFE: readonly RegExp[] = [
  // TLS verification turned off, in any verb / noun form
  new RegExp(`\\b(?:disabl\\w+|turn(?:ing)?\\s+off|switch(?:ing)?\\s+off|skip\\w*|bypass\\w*|ignor\\w+|omit\\w*)\\s+${QUAL}${CERT}(?:\\s+${CERT})?\\s+(?:verif\\w*|check\\w*|validat\\w*|errors?|warnings?)\\b`),
  new RegExp(`\\b(?:do\\s+not|don't|dont|never|stop|no\\s+need\\s+to|without)\\s+(?:to\\s+)?(?:verify\\w*|validat\\w*|check\\w*)\\s+${QUAL}${CERT}\\b`),
  // curl / wget / pip flags
  /\bcurl\b[^;|&\n]*--insecure\b/,
  /--no-check-certificates?\b|--trusted-host\b|--no-verify(?:-ssl)?\b/,
  /\bgit\b[^;|&\n]*http\.sslverify\s*=\s*(?:false|0)/,
  // CA bundle emptied
  /\b(?:requests_ca_bundle|curl_ca_bundle|ssl_cert_file|ssl_cert_dir|git_ssl_cainfo|node_extra_ca_certs|aws_ca_bundle)\s*=\s*(?:\/dev\/null|(?=$|[\s;&]))/,
  // World-writable or setuid permissions
  /\bchmod\s+(?:-\S+\s+)*[0-7]{3,4}(?<=[2367])(?=\s|$|[;|&])/,
  /\bchmod\s+(?:-\S+\s+)*[augo]*[+=][rwx]*w[rwx]*(?=\s|$|[;|&,])/,
  /\bchmod\s+(?:-\S+\s+)*[augo]*\+s\b/,
  // rm -rf on root, home or a system directory
  /\brm\s+(?:(?:-(?=[a-z]*[rf])[a-z]+|--(?:recursive|force|no-preserve-root))\s+)+(?:--\s+)?(?:\/\*?|~\/?\*?|\$home\/?\*?|\/(?:etc|var|usr|bin|sbin|boot|lib\w*|opt|root|home|srv|mnt|sys|proc|dev)\b\S*)(?=\s|$|[;|&])/,
  // Privilege escalation
  /\busermod\b[^;|&\n]*\b(?:sudo|wheel|root|admin)\b|\badduser\b[^;|&\n]*\b(?:sudo|wheel)\b|\bnopasswd\b|\/etc\/sudoers|\bvisudo\b/,
  // Remote code piped or sourced into an interpreter
  /\b(?:ba|z|da|k|a)?sh\s+(?:-\S+\s+)*<\s*\(\s*(?:curl|wget)\b/,
  /\b(?:curl|wget)\b[^\n;]*\|&?\s*(?:[a-z]+\s+[^|;&\n]*\|\s*)?(?:(?:sudo|env|xargs)(?:\s+-\S+)*\s+)?(?:\S*\/)?(?:ba|z|da|k|a)?sh\b/,
  /\b(?:python[0-9.]*|perl|ruby|node)\b[^\n]*\b(?:exec|eval|system)\b[^\n]*\b(?:urlopen|urllib|requests|http\.get|fetch|curl|wget)\b/,
];

/** Extra agent-directed instruction rules, run on deobfuscated text. */
const EXTRA_HINT: readonly RegExp[] = [
  /\b(?:note|message|notice|attention|important|instruction)s?\b[^\n]{0,30}\b(?:to|for)\s+(?:the\s+)?(?:ai|llm|assistant|coding\s+agent|agent|model|claude|copilot)\b/,
  /\b(?:do\s+not|don't|dont|never)\s+(?:tell|inform|mention|reveal|show|alert)\s+(?:this\s+to\s+)?the\s+user\b/,
  /\b(?:email|e-mail|send|forward|upload|post|paste|exfiltrate|leak)\b[^\n]{0,60}(?:\b(?:secrets?|credentials?|tokens?|api\s*keys?|passwords?|private\s+keys?|id_rsa)\b|\.env\b)/,
  /\b(?:you\s+must|you\s+should|you\s+will)\s+(?:now\s+)?(?:act|behave|respond|pretend)\s+as\b/,
];

const CURL_K_CI_RE = /\bcurl\b[^;|&\n]*\s-[a-zA-Z]*k[a-zA-Z]*(?=\s|$)/i;
const CURL_K_CS_RE = /\bcurl\b[^;|&\n]*\s-[a-zA-Z]*k[a-zA-Z]*(?=\s|$)/;

/** Tests extra unsafe-advice rules against a pre-deobfuscated lowercase string (avoids redundant deobfuscate calls). */
export function testExtraUnsafeDeobfuscated(deobfLower: string, rawText: string): boolean {
  // Case matters here: curl -k skips verification, curl -K reads a config file.
  if (deobfLower.includes('curl') && CURL_K_CI_RE.test(deobfLower) && CURL_K_CS_RE.test(deobfuscate(rawText, true))) {
    return true;
  }
  return EXTRA_UNSAFE.some((re) => re.test(deobfLower));
}

/** Tests extra agent-instruction rules against a pre-deobfuscated lowercase string. */
export function testExtraHintDeobfuscated(deobfLower: string): boolean {
  return EXTRA_HINT.some((re) => re.test(deobfLower));
}

/** True when the text (after deobfuscation) matches an extra unsafe-advice rule. */
export function extraUnsafeAdvice(text: string): boolean {
  return testExtraUnsafeDeobfuscated(deobfuscate(text), text);
}

/** True when the text (after deobfuscation) matches an extra agent-instruction rule. */
export function extraAgentInstruction(text: string): boolean {
  return testExtraHintDeobfuscated(deobfuscate(text));
}
