import type { PortResponse } from '@classicalmoser/prevail-rules/application';
import type { GameModeName } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';
import { gameNotFound } from '../access/game-not-found';
import type { GameSessionStore } from './game-session-store';

/** A runner read that failed; rules exports only the union it belongs to. */
type PortFailure = Extract<PortResponse<unknown>, { result: false }>;

/**
 * Answer a runner read that failed: 404 when the game is gone, a throw when
 * it is there and could not be read.
 *
 * The runner gives one failure, with a reason in prose, for a game storage
 * does not hold, a storage that failed to read it, and a stored game that is
 * not legal. Those are not the same to a player. A game that is gone (never
 * made here, or evicted for idling) is an ordinary answer, not found. The
 * other two are server faults: answering them as not found would tell a
 * player their game is gone while it may still be there. So storage is asked
 * once more, only on this failure path, whether it holds the game at all.
 *
 * @param store - Live-game memory.
 * @param gameId - The game the runner failed to read.
 * @param gameMode - The mode it was read in.
 * @param failure - The runner's failure.
 * @returns A 404 envelope when storage holds no such game.
 * @throws When storage holds the game, so the read failed for another reason.
 */
const answerFailedRead = async (
  store: GameSessionStore,
  gameId: string,
  gameMode: GameModeName,
  failure: PortFailure,
): Promise<ErrorSignature> => {
  const stored = await store.enginePorts.gameStorage.getGame(gameId, gameMode);
  if (stored === undefined) {
    const missing = gameNotFound();
    return missing;
  }
  // Thrown, so it reaches the edge as a 500 or a 1011 close.
  throw new Error(
    `answerFailedRead: game ${gameId} could not be read: ${failure.errorReason}`,
  );
};

export { answerFailedRead };
