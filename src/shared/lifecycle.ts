import type { DrillScenario } from './types';
import { sampleSource } from './provenance';

// The built-in exercises have their own lifecycle. Never let a matching Jira
// key replace one of them, or a sample-derived publication replace a real one.
export function sourceKey(d: DrillScenario): string {
  const domain = d.createdBy === 'demo' ? 'seed' : sampleSource(d) ? 'sample' : 'jira';
  return domain + '/' + d.sourceIncidentId.trim().toUpperCase();
}

// IDs increase with draft creation, including the transition from 999 to 1000.
// A retired latest version remains a barrier. Never fall back to older advice.
export function versions(rows: DrillScenario[]): DrillScenario[] {
  const latest = new Map<string, string>();
  const ordered = [...rows].sort((a, b) => a.drillId.localeCompare(b.drillId, 'en', { numeric: true }));
  for (const d of ordered) {
    if (d.status !== 'draft') latest.set(sourceKey(d), d.drillId);
  }
  return ordered.map(d => {
    const current = latest.get(sourceKey(d));
    if (current && d.drillId.localeCompare(current, 'en', { numeric: true }) < 0) {
      return { ...d, status: 'retired', superseded: true };
    }
    return d;
  });
}
