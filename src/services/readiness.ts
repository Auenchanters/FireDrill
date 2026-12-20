import { readiness } from '../shared/readiness';
import { sanitizeSingleLine } from '../shared/sanitize';
import type { ServiceReadiness } from '../shared/types';
import { filterVisibleDrills } from './access';
import { getAllSettings, listAttempts, listDrills } from './db';
import { getAllDemoServices } from './demo';
import { readinessResponders } from './incidents';

// Use one caller-visible incident window and the same Graph batch for the table
// and both MCP tools. A service filter may narrow attempts, never the roster sample.
export async function loadReadiness(service?: string, cloudId?: string): Promise<ServiceReadiness[]> {
  const [settings, published] = await Promise.all([
    getAllSettings(), listDrills({ status: 'published' }),
  ]);
  const drills = await filterVisibleDrills(published, settings.demoMode);
  const byName = new Map<string, string>();
  for (const name of [
    ...drills.map(d => d.serviceName),
    ...(settings.demoMode ? getAllDemoServices() : []),
  ]) {
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), name);
  }
  const requested = service?.trim();
  // A typed service that has no published drill or demo data is unknown. Do not run
  // the site-wide incident scan for an arbitrary name: return an empty row instead.
  const requestedKnown = Boolean(requested && byName.has(requested.toLowerCase()));
  const requested = service ? sanitizeSingleLine(service, 255) : undefined;
  if (requested) byName.set(requested.toLowerCase(), requested);
  const services = [...byName.values()].sort((a, b) => a.localeCompare(b));
  if (!services.length) return [];

  const ids = drills.filter(d => !requested || d.serviceName.toLowerCase() === requested.toLowerCase())
    .map(d => d.drillId);
  const scan = requested && !requestedKnown ? [] : services;
  const [attempts, teams] = await Promise.all([
    ids.length ? listAttempts({ drillIds: ids }) : [],
    scan.length
      ? readinessResponders(scan, settings, drills, cloudId)
      : Promise.resolve(services.map(() => [])),
  ]);
  const now = new Date();
  return services.flatMap((name, index) => requested && name !== requested
    ? [] : [readiness(name, teams[index], attempts, drills, now)]);
}
