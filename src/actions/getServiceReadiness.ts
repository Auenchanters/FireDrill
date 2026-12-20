import {
  formatActionOutput,
  formatReadinessSummary,
} from '../shared/format';
import { sanitizeSingleLine } from '../shared/sanitize';
import { logEvent } from '../services/logger';
import { loadReadiness } from '../services/readiness';

interface ServicePayload {
  serviceName?: string;
  inputs?: { serviceName?: string };
}

const CONTROL_CHAR_RE = /[\r\n\u0000-\u001f\u007f]/;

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
    if (CONTROL_CHAR_RE.test(rawServiceName)) {
      return "FireDrill couldn't compute service readiness because the serviceName is invalid (control characters and newlines are not allowed).";
    }
    const serviceName = rawServiceName.trim();
    if (!serviceName || serviceName.length > 255) {
      return "FireDrill couldn't compute service readiness because no serviceName was provided. Try passing a service name.";
    }

    const cloudId = typeof context?.cloudId === 'string' ? context.cloudId : undefined;
    const [result] = await loadReadiness(serviceName, cloudId);
    const rawServiceName = payload?.serviceName ?? payload?.inputs?.serviceName ?? '';
    const serviceName = typeof rawServiceName === 'string' ? sanitizeSingleLine(rawServiceName) : '';
    if (!serviceName || rawServiceName.trim().length > 255 || serviceName.length > 255) {
      return "FireDrill couldn't compute service readiness because no serviceName was provided. Try passing a service name.";
    }

    const [result] = await loadReadiness(serviceName, context?.cloudId);
    await logEvent({
      kind: 'mcp',
      action: 'get-service-readiness',
      outcome: result.responderCount > 0 || result.publishedDrillIds.length > 0 ? 'hit' : 'miss',
      targetRef: serviceName.toLowerCase(),
      durationMs: Date.now() - started,
    });
    const text = formatReadinessSummary(result);
    return formatActionOutput(text, result, { untrustedEvidence: true });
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
