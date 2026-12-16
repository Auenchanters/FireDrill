import type { Debrief, PlayState } from '../../../../src/shared/types';

export interface MoveResult {
  state: PlayState;
  debrief: Debrief | null;
  syncError: string | null;
  debriefError: string | null;
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * Confirms a move with the backend and loads the debrief once the outage is resolved.
 *
 * `choose` stores nothing and `finishAttempt` replays the whole path on the server. A failed
 * `choose` can therefore keep the local state, and a failed final move must still ask for the
 * debrief: otherwise the player sees "resolved" with no score and no way to retry.
 */
export async function submitMove(
  local: PlayState,
  choose: (() => Promise<PlayState>) | undefined,
  finish: (state: PlayState) => Promise<Debrief>,
): Promise<MoveResult> {
  let state = local;
  let syncError: string | null = null;
  try {
    if (choose) state = await choose();
  } catch (err) {
    syncError = messageOf(err, 'Could not sync choice with backend.');
  }
  if (!state.resolved) return { state, debrief: null, syncError, debriefError: null };

  // From here the debrief outcome says everything the player needs to know.
  try {
    return { state, debrief: await finish(state), syncError: null, debriefError: null };
  } catch (err) {
    return {
      state,
      debrief: null,
      syncError: null,
      debriefError: messageOf(err, 'Could not save attempt and load debrief.'),
    };
  }
}
