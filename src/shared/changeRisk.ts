// Pure pre-flight code-review risk engine for the `check-change-risk` read-only MCP tool.
// Zero @forge/* or DOM imports.
import { usableMatches } from './format';
import { capSymptomText, matchIncidents, normalise } from './matcher';
import { sanitizeSingleLine } from './sanitize';
import type { IncidentMemory, MatchResult, ServiceReadiness } from './types';

export type ChangeRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ChangeRiskInput {
  serviceName: string;
  changedPaths?: string;
  diffSummary?: string;
}

export interface ChangeRiskResult {
  service: string;
  riskLevel: ChangeRiskLevel;
  matchedIncidents: MatchResult[];
  guardrailsToVerify: string[];
  knownTraps: string[];
  configFlagsInvolved: string[];
  readiness: {
    drilledCount: number;
    responderCount: number;
    lastDrillAt: string | null;
  };
  recommendedDrillIds: string[];
  isSampleOnly: boolean;
}

const ENV_FLAG_RE = /\b[A-Z][A-Z0-9_]{3,}\b/g;
const KEBAB_CONFIG_RE = /\b([a-z][a-z0-9]+-[a-z0-9-]+)\s*=/g;
const IGNORED_UPPER = new Set(['HTTP', 'HTTPS', 'JSON', 'YAML', 'TODO', 'NOTE', 'WARN', 'ERROR', 'NONE', 'TRUE', 'FALSE']);

function tokenizePaths(changedPaths?: string): string {
  if (!changedPaths) return '';
  return changedPaths
    .split(/[\r\n,]+/)
    .map((p) =>
      p
        .trim()
        .replace(/\.[^./\\]+$/, '')
        .replace(/[/\\._-]+/g, ' '),
    )
    .filter(Boolean)
    .join(' ');
}

function extractConfigFlags(texts: readonly string[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(ENV_FLAG_RE)) {
      const token = m[0];
      if (!IGNORED_UPPER.has(token) && token.includes('_')) {
        found.add(token);
      }
    }
    for (const m of text.matchAll(KEBAB_CONFIG_RE)) {
      found.add(m[1]);
    }
  }
  return Array.from(found);
}

export function evaluateChangeRisk(
  input: ChangeRiskInput,
  memory: IncidentMemory[],
  readiness: ServiceReadiness | null,
  isSampleOnly: boolean,
): ChangeRiskResult {
  const service = sanitizeSingleLine(input.serviceName, 255);
  const pathTokens = tokenizePaths(input.changedPaths);
  const diffText = (input.diffSummary ?? '').trim();
  const query = capSymptomText([service, pathTokens, diffText].filter(Boolean).join(' ').trim());

  const scored = query
    ? usableMatches(matchIncidents(query, memory, { service, limit: 3 }))
    : [];

  const guardrailsToVerify = Array.from(
    new Set(scored.map((m) => m.verifiedFix).filter(Boolean)),
  );
  const knownTraps = Array.from(
    new Set(scored.map((m) => m.trap).filter(Boolean)),
  );
  const configFlagsInvolved = extractConfigFlags([...guardrailsToVerify, ...knownTraps]);
  const recommendedDrillIds = Array.from(
    new Set([
      ...scored.flatMap((m) => (m.drillId ? [m.drillId] : [])),
      ...(readiness?.publishedDrillIds ?? []),
    ]),
  );

  // Check if the planned diff / paths touch a known trap term or config flag.
  const changeTokens = new Set(normalise(`${pathTokens} ${diffText}`));
  const changeUpper = `${input.changedPaths ?? ''} ${diffText}`.toUpperCase();
  const touchesFlag = configFlagsInvolved.some((flag) => {
    const upper = flag.toUpperCase();
    if (changeUpper.includes(upper)) return true;
    const flagWords = normalise(flag).filter((w) => w.length >= 4);
    return flagWords.length > 0 && flagWords.some((w) => changeTokens.has(w));
  });
  const trapTerms = new Set(
    knownTraps.flatMap((t) => normalise(t)).filter((w) => w.length >= 4),
  );
  const touchesTrap = Array.from(changeTokens).some((t) => trapTerms.has(t));

  const drilledCount = readiness?.drilledCount ?? 0;
  const responderCount = readiness?.responderCount ?? 0;
  const lastDrillAt = readiness?.lastDrillAt ?? null;
  const readinessPct = responderCount > 0 ? Math.round((drilledCount / responderCount) * 100) : null;

  const hasStrongMatch = scored.some((m) => m.score >= 60);
  const hasAnyMatch = scored.length > 0;

  let riskLevel: ChangeRiskLevel = 'LOW';
  if (hasStrongMatch && (touchesFlag || touchesTrap || (readinessPct !== null && readinessPct < 50))) {
    riskLevel = 'HIGH';
  } else if (
    hasAnyMatch ||
    (readinessPct !== null && readinessPct < 85 && (readiness?.publishedDrillIds.length ?? 0) > 0)
  ) {
    riskLevel = 'MEDIUM';
  }

  return {
    service,
    riskLevel,
    matchedIncidents: scored,
    guardrailsToVerify,
    knownTraps,
    configFlagsInvolved,
    readiness: {
      drilledCount,
      responderCount,
      lastDrillAt,
    },
    recommendedDrillIds,
    isSampleOnly,
  };
}
