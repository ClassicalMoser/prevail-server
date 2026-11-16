import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * What the creator is told when a write fails: a fixed message, so storage's
 * own reason never reaches a client.
 */
const CREATE_GAME_FAILED: ErrorSignature = {
  message: 'Failed to create game',
  status: 500,
  success: false,
};

/**
 * Save a new game and open the event stream its setup events will go into.
 *
 * The game is saved first because the engine appends events to a game that
 * must already exist. The stream opens at the game's current round number,
 * which is 0 during setup: the engine files each event under the round it is
 * applied in, so setup events need a round 0 stream waiting.
 *
 * A failure answers the creator with the fixed 'Failed to create game'.
 * Storage's own reason can name its internals, so it goes to the server log
 * instead, where the operator can act on it.
 *
 * @param store - Live-game memory, which holds the engine ports and the logger.
 * @param game - The game from `buildNewGame`.
 * @returns A 500 envelope when either write fails, otherwise undefined.
 */
const persistNewGame = async (
  store: GameSessionStore,
  game: Game,
): Promise<ErrorSignature | undefined> => {
  // A failed write is a server fault (500), not something the creator can fix.
  const saved = await store.enginePorts.gameStorage.saveNewGame(game);
  if (!saved.result) {
    store.logger.error(
      `persistNewGame: saving game ${game.id} failed: ${saved.errorReason}`,
    );
    return CREATE_GAME_FAILED;
  }

  // Without this stream the first setup event would have nowhere to be filed.
  const stream = await store.enginePorts.eventStreamStorage.newEventStream(
    game.id,
    game.gameState.currentRoundState.roundNumber,
  );
  if (!stream.result) {
    store.logger.error(
      `persistNewGame: opening the event stream of game ${game.id} failed: ${stream.errorReason}`,
    );
    return CREATE_GAME_FAILED;
  }

  return undefined;
};

export { persistNewGame };
