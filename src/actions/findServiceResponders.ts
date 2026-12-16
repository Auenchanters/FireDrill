import {
  formatActionOutput,
  formatRespondersSummary,
} from '../shared/format';
import { readiness } from '../shared/readiness';
import { visibleDrills as listDrills } from '../services/access';
import { listAttempts } from '../services/db';
import { getRespondersForService } from '../services/incidents';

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

    const [drills, responders] = await Promise.all([
      listDrills({ status: 'published' }),
      getRespondersForService(serviceName, {
        allowGraph: true,
        cloudId: context?.cloudId,
      }),
    ]);

    const publishedIds = drills
      .filter((d) => d.serviceName.toLowerCase() === serviceName.toLowerCase())
      .map((d) => d.drillId);
    const attempts =
      publishedIds.length > 0 ? await listAttempts({ drillIds: publishedIds }) : [];

    const result = readiness(
      serviceName,
      responders,
      attempts,
      drills,
      new Date(),
    );
    const text = formatRespondersSummary(result);
    return formatActionOutput(text, result);
  } catch (err) {
    console.error('find-service-responders failed:', err);
    return "FireDrill couldn't find service responders because of an internal error. Try checking the Readiness tab in Jira.";
  }
}
