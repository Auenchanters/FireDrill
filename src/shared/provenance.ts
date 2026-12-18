import type { DrillScenario } from './types';

// New drafts retain this server-set flag even after the site removes the original samples.
export function sampleSource(drill: Pick<DrillScenario, 'createdBy'> & { sampleSource?: boolean }): boolean {
  return drill.createdBy === 'demo' || drill.sampleSource === true;
}
