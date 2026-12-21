import {
  formatActionOutput,
  formatReadinessSummary,
} from '../shared/format';
import { hasControlChars, sanitizeSingleLine } from '../shared/sanitize';
import { logEvent } from '../services/logger';
import { loadReadiness } from '../services/readiness';

interface ServicePayload {
  serviceName?: string;
  inputs?: { serviceName?: string };
}



export async function handler(
  payload: ServicePayload,
  context?: { cloudId?: string },
): Promise<string> {
  const started = Date.now();
  try {
    const rawServiceName = payload?.serviceName ?? payload?.inputs?.serviceName;
    if (typeof rawServiceName !== 'string') {
      return "FireDrill couldn't compute service readiness because no serviceName was provided. Try passing a service name.";
    }
    // Control characters and line breaks never name a service; rejecting them
    // stops a crafted serviceName from injecting new lines into MCP output (EXP-07).
    if (hasControlChars(rawServiceName)) {
      return "FireDrill couldn't compute service readiness because the serviceName is invalid (control characters and newlines are not allowed).";
    }
    const serviceName = sanitizeSingleLine(rawServiceName);
    if (!serviceName || rawServiceName.trim().length > 255 || serviceName.length > 255) {
      return "FireDrill couldn't compute service readiness because no serviceName was provided. Try passing a service name.";
    }

    const cloudId = typeof context?.cloudId === 'string' ? context.cloudId : undefined;
    const [result] = await loadReadiness(serviceName, cloudId);
    const logPromise = logEvent({
      kind: 'mcp',
      action: 'get-service-readiness',
      outcome: result.responderCount > 0 || result.publishedDrillIds.length > 0 ? 'hit' : 'miss',
      targetRef: serviceName.toLowerCase(),
      durationMs: Date.now() - started,
    });
    const text = formatReadinessSummary(result);
    const output = formatActionOutput(text, result, { untrustedEvidence: true });
    await logPromise;
    return output;
  } catch (err) {
    console.error('get-service-readiness failed:', err);
    await logEvent({
      kind: 'mcp',
      action: 'get-service-readiness',
      outcome: 'error',
      reasonCode: 'internal_error',
      durationMs: Date.now() - started,
    });
    return "FireDrill couldn't compute service readiness because of an internal error. Try opening the Readiness tab in Jira.";
  }
}
