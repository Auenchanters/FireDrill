import {
  formatActionOutput,
  formatReadinessSummary,
} from '../shared/format';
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
    const text = formatReadinessSummary(result);
    return formatActionOutput(text, result);
  } catch (err) {
    console.error('get-service-readiness failed:', err);
    return "FireDrill couldn't compute service readiness because of an internal error. Try opening the Readiness tab in Jira.";
  }
}
