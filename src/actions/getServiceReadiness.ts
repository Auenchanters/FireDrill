import {
  formatActionOutput,
  formatReadinessSummary,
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
      return "FireDrill couldn't compute service readiness because no serviceName was provided. Try passing a service name.";
    }

    const [result] = await loadReadiness(serviceName, context?.cloudId);
    const text = formatReadinessSummary(result);
    return formatActionOutput(text, result);
  } catch (err) {
    console.error('get-service-readiness failed:', err);
    return "FireDrill couldn't compute service readiness because of an internal error. Try opening the Readiness tab in Jira.";
  }
}
