import { describe, expect, it, vi } from 'vitest';
import drillJson from '../../src/demo/drills/DRILL-101.json';
import { applyChoice, startState } from '../../src/shared/engine';
import type { Debrief, DrillScenario, PlayState } from '../../src/shared/types';
import { submitMove } from '../../static/main-ui/src/warroom/submitMove';

const drill = drillJson as DrillScenario;

function play(...choiceIds: string[]): PlayState {
  return choiceIds.reduce((state, id) => applyChoice(drill, state, id), startState(drill));
}

const midway = play('c1a');
const resolved = play('c1a', 'c2c', 'c3a');
const debrief = { verifiedFixSummary: drill.verifiedFixSummary } as Debrief;
const offline = () => Promise.reject(new Error('network down'));

describe('submitMove (FD-040)', () => {
  it('runs the local path without a per-choice RPC and finishes only on resolution', async () => {
    const finish = vi.fn().mockResolvedValue(debrief);
    expect((await submitMove(midway, undefined, finish)).state).toBe(midway);
    expect(finish).not.toHaveBeenCalled();
    expect((await submitMove(resolved, undefined, finish)).debrief).toBe(debrief);
    expect(finish).toHaveBeenCalledExactlyOnceWith(resolved);
  });

  it('uses the confirmed state and does not finish before the outage is resolved', async () => {
    const confirmed = play('c1a');
    const finish = vi.fn();
    const result = await submitMove(midway, async () => confirmed, finish);
    expect(result).toEqual({ state: confirmed, debrief: null, syncError: null, debriefError: null });
    expect(result.state).toBe(confirmed);
    expect(finish).not.toHaveBeenCalled();
  });

  it('keeps the local state and warns when a move midway cannot sync', async () => {
    const finish = vi.fn();
    const result = await submitMove(midway, offline, finish);
    expect(result).toEqual({ state: midway, debrief: null, syncError: 'network down', debriefError: null });
    expect(finish).not.toHaveBeenCalled();
  });

  it('still loads the debrief when only the final move fails to sync', async () => {
    const finish = vi.fn().mockResolvedValue(debrief);
    const result = await submitMove(resolved, offline, finish);
    expect(finish).toHaveBeenCalledExactlyOnceWith(resolved);
    expect(result).toEqual({ state: resolved, debrief, syncError: null, debriefError: null });
  });

  it.each([
    ['only the debrief fails', async () => resolved],
    ['the backend is unreachable for both calls', offline],
  ])('reports a debrief error, which offers a retry, when %s', async (_, choose) => {
    const result = await submitMove(resolved, choose, offline);
    expect(result).toEqual({ state: resolved, debrief: null, syncError: null, debriefError: 'network down' });
  });
});
