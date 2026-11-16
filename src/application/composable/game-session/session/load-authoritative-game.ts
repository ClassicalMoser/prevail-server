import { gameSchema } from '@classicalmoser/prevail-rules/domain';
import type { Game, GameModeName } from '@classicalmoser/prevail-rules/domain';
import type { GameSessionStore } from './game-session-store';

/**
 * Load the authoritative game for a session.
 *
 * The engine port delivers unknown data, so it is read as a game before use.
 *
 * @param store - Live-game memory.
 * @param gameId - Game to load.
 * @param gameMode - Mode the caller expects the stored game to use.
 * A game storage does not hold is absent, and callers answer it as not
 * found. A failed read, or a record that is not a valid game, is a server
 * fault: it throws, so it reaches the edge as a 500 or a 1011 close rather
 * than telling a player their game is gone.
 *
 * TODO(wrong): a failed load now throws; only a missing game is undefined.
 * @returns The authoritative game, or undefined when it is missing or the load fails.
 * @returns The authoritative game, or undefined when storage has no such game.
 * @throws When storage reports a failure, or the stored record is not a game.
 */
const loadAuthoritativeGame = async (
  store: GameSessionStore,
  gameId: string,
  gameMode: GameModeName,
): Promise<Game | undefined> => {
  const gameResult = await store.enginePorts.gameStorage.getGame(
    gameId,
    gameMode,
  );
  // TODO(wrong): only a missing game reads as gone now; a failed load throws.
  // A missing or failed load reads as a game that is gone, which callers answer
  // as not found.
  // Storage answers nothing for an id it never stored, or one that was evicted:
  // that game is gone, and callers answer not found.
  if (gameResult === undefined) {
    return undefined;
  }
  // Storage that fails to read a game it holds is a server fault. Reading it as
  // absent would tell the player their game is gone while it may still be there.
  if (!gameResult.result) {
    throw new Error(
      `loadAuthoritativeGame: game ${gameId} failed to load: ${gameResult.errorReason}`,
    );
  }
  // The engine port hands back unknown data; a record that is not a valid game
  // is corrupt state, a bug, and is not answered as an absent game either.
  const parsed = gameSchema.safeParse(gameResult.data);
  if (!parsed.success) {
    throw new Error(
      `loadAuthoritativeGame: game ${gameId} is not a valid game: ${parsed.error.message}`,
    );
  }
  return parsed.data;
};

export { loadAuthoritativeGame };
