import { evaluateChangeRisk } from '../shared/changeRisk';
import { formatActionOutput, formatChangeRiskSummary } from '../shared/format';
import { hasControlChars, sanitizeSingleLine } from '../shared/sanitize';
import { listMergedIncidents } from '../services/incidents';
import { logEvent } from '../services/logger';
import { loadReadiness } from '../services/readiness';

interface ChangeRiskPayload {
  serviceName?: string;
  changedPaths?: string;
  diffSummary?: string;
  inputs?: {
    serviceName?: string;
    changedPaths?: string;
    diffSummary?: string;
  };
}

export async function handler(
  payload: ChangeRiskPayload,
  context?: { cloudId?: string },
): Promise<string> {
  const started = Date.now();
  try {
    const rawService = payload?.serviceName ?? payload?.inputs?.serviceName ?? '';
    // Control characters, line breaks and bidi overrides never name a service (EXP-07).
    if (typeof rawService === 'string' && hasControlChars(rawService)) {
      return "FireDrill couldn't check change risk because the serviceName is invalid (control characters and newlines are not allowed).";
    }
    const serviceName = typeof rawService === 'string' ? sanitizeSingleLine(rawService) : '';
    if (!serviceName || (typeof rawService === 'string' && rawService.trim().length > 255) || serviceName.length > 255) {
      return "FireDrill couldn't check change risk because no serviceName was provided. Try passing a service name.";
    }

    const rawPaths = payload?.changedPaths ?? payload?.inputs?.changedPaths;
    const rawDiff = payload?.diffSummary ?? payload?.inputs?.diffSummary;
    const changedPaths = typeof rawPaths === 'string' ? rawPaths.trim() : '';
    const diffSummary = typeof rawDiff === 'string' ? rawDiff.trim() : '';
    if (changedPaths.length > 2000) {
      return 'Shorten changedPaths to at most 2,000 characters.';
    }
    if (diffSummary.length > 8000) {
      return 'Shorten diffSummary to at most 8,000 characters.';
    }

    const [visible, readinessRows] = await Promise.all([
      listMergedIncidents('asUser'),
      loadReadiness(serviceName, context?.cloudId),
    ]);
    const real = visible.filter((i) => !i.isDemo);
    const memory = real.length > 0 ? real : visible;
    const isSampleOnly = real.length === 0 && memory.length > 0;
    const readiness = readinessRows[0] ?? null;

    const result = evaluateChangeRisk(
      {
        serviceName,
        ...(changedPaths ? { changedPaths } : {}),
        ...(diffSummary ? { diffSummary } : {}),
      },
      memory,
      readiness,
      isSampleOnly,
    );

    const text = formatChangeRiskSummary(result);
    const logPromise = logEvent({
      kind: 'mcp',
      action: 'check-change-risk',
      outcome: result.matchedIncidents.length > 0 ? 'hit' : 'miss',
      targetRef: serviceName.toLowerCase(),
      score: result.matchedIncidents[0]?.score ?? 0,
      reasonCode: result.riskLevel.toLowerCase(),
      durationMs: Date.now() - started,
    });
    const notice =
      isSampleOnly && (result.matchedIncidents.length > 0 || result.readiness.responderCount > 0)
        ? 'Sample data for practice only. Do not use this guidance in production.\n'
        : '';
    const output = formatActionOutput(notice + text, result, { untrustedEvidence: true });
    await logPromise;
    return output;
  } catch (err) {
    console.error('check-change-risk failed:', err);
    await logEvent({
      kind: 'mcp',
      action: 'check-change-risk',
      outcome: 'error',
      reasonCode: 'internal_error',
      durationMs: Date.now() - started,
    });
    return "FireDrill couldn't check change risk because of an internal error. Try reviewing the FireDrill Readiness tab in Jira.";
  }
}
