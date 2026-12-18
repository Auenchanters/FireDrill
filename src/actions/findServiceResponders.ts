import {
  formatActionOutput,
  formatRespondersSummary,
} from '../shared/format';
import { loadReadiness } from '../services/readiness';

interface ServicePayload {
  serviceName?: string;
  inputs?: { serviceName?: string };
}

export async function handler(
  payload: ServicePayload,
  context?: { cloudId?: string },
): Promise<string> {
  try {
    const serviceName = (
      payload?.serviceName ??
      payload?.inputs?.serviceName ??
      ''
    ).trim();
    if (!serviceName || serviceName.length > 255) {
      return "FireDrill couldn't find service responders because no serviceName was provided. Try passing a service name.";
    }

    const [result] = await loadReadiness(serviceName, context?.cloudId);
    const text = formatRespondersSummary(result);
    return formatActionOutput(text, result);
  } catch (err) {
    console.error('find-service-responders failed:', err);
    return "FireDrill couldn't find service responders because of an internal error. Try checking the Readiness tab in Jira.";
  }
}
