import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports';
import { gameNotFound } from '@application/composable/game-session/access/game-not-found';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionMeta } from '@application/composable/game-session/session/game-session-meta';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { loadAuthoritativeGame } from '@application/composable/game-session/session/load-authoritative-game';

/**
 * The subject who played a game: the human of a vs-bot game, or the creator
 * of a bot-vs-bot game, who watched and stepped it.
 *
 * @param meta - The game's session record.
 * @returns That subject.
 */
const playerOf = (meta: GameSessionMeta): string =>
  meta.kind === 'vsBot' ? meta.humanSubject : meta.creatorSubject;

/**
 * Serve a finished game whole, for replay: both armies, every event in order,
 * and the final state, with every card in view.
 *
 * Only the subject who played the game may replay it, the same subject who
 * could open its socket; anyone else is 403. A game still in play is 409,
 * because its hands are still secret and the whole game would show them. A
 * game this process does not hold is 404: live games are in memory only, so
 * a finished game can be replayed until it is evicted for idling.
 *
 * @param store - Live-game memory.
 * @param subject - Who is asking.
 * @param gameId - The game to replay.
 * @returns The whole game, or a 404, 403 or 409 envelope.
 */
const getGameReplay = async (
  store: GameSessionStore,
  subject: string,
  gameId: string,
): Promise<DataErrorSignature<Game>> => {
  const meta = store.metaByGameId.get(gameId);
  if (meta === undefined) {
    const missing = gameNotFound();
    return missing;
  }
  // The same subject who could open the game's socket; the game names no
  // Auth0 subject itself, so the session record is where it is read.
  if (playerOf(meta) !== subject) {
    const refused: DataErrorSignature<Game> = {
      message: 'Game not assigned to this player',
      status: 403,
      success: false,
    };
    return refused;
  }

  // Loaded on the game queue, so a replay never reads a game mid-step.
  const replay: DataErrorSignature<Game> = await enqueue(
    store,
    gameId,
    async (): Promise<DataErrorSignature<Game>> => {
      const game = await loadAuthoritativeGame(store, gameId, meta.gameMode);
      if (game === undefined) {
        const missing = gameNotFound();
        return missing;
      }
      // A game is over once it names a winner (§11.3: there is no draw).
      // Until then the whole game would show both hands.
      if (game.gameState.winner === undefined) {
        const inPlay: DataErrorSignature<Game> = {
          message: 'The game is not over',
          status: 409,
          success: false,
        };
        return inPlay;
      }
      return { data: game, success: true };
    },
  );
  return replay;
};

export { getGameReplay };
