import type { RunnerFailureResponse } from '@classicalmoser/prevail-rules/application';
import type { ErrorSignature } from '@ports';
import { gameNotFound } from '../access/game-not-found';

// TODO(wrong): the runner names the cause of a failure now (since
// prevail-rules b0d344a4), so storage is not asked again; `gameNotFound` is
// the gone game, and every other cause is a fault. `gameModeMismatch` is a
// fault too: the mode asked for is the one this server recorded at creation.
/**
 * Answer a runner read that failed: 404 when the game is gone, a throw when
 * it is there and could not be read.
 *
 * The runner gives one failure, with a reason in prose, for a game storage
 * does not hold, a storage that failed to read it, and a stored game that is
 * not legal. Those are not the same to a player. A game that is gone (never
 * made here, or evicted for idling) is an ordinary answer, not found. The
 * other two are server faults: answering them as not found would tell a
 * player their game is gone while it may still be there.
 *
 * @param gameId - The game the runner failed to read.
 * @param failure - The runner's failure.
 * @returns A 404 envelope when the runner found no such game.
 * @throws For any other cause.
 */
const answerFailedRead = (
  gameId: string,
  failure: RunnerFailureResponse,
): ErrorSignature => {
  if (failure.failure === 'gameNotFound') {
    const missing = gameNotFound();
    return missing;
  }
  // Thrown, so it reaches the edge as a 500 or a 1011 close.
  throw new Error(
    `answerFailedRead: game ${gameId} could not be read: ${failure.errorReason}`,
  );
};

export { answerFailedRead };
