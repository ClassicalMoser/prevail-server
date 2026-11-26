import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports';
import { gameNotFound } from '@application/composable/game-session/access/game-not-found';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { loadAuthoritativeGame } from '@application/composable/game-session/session/load-authoritative-game';

/**
 * Serve a finished game whole, for replay: both armies, every event in order,
 * and the final state, with every card in view.
 *
 * Any subject may replay a finished game: played games are public, with no
 * personal data, chat or anything else to redact. A game still in play is 409,
 * because its hands are still secret and the whole game would show them. A
 * game this process does not hold is 404: live games are in memory only, so
 * a finished game can be replayed until it is evicted for idling.
 *
 * @param store - Live-game memory.
 * @param _subject - Who is asking; any subject may replay.
 * @param gameId - The game to replay.
 * @returns The whole game, or a 404 or 409 envelope.
 */
const getGameReplay = async (
  store: GameSessionStore,
  _subject: string,
  gameId: string,
): Promise<DataErrorSignature<Game>> => {
  const meta = store.metaByGameId.get(gameId);
  if (meta === undefined) {
    const missing = gameNotFound();
    return missing;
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
      // A game is over once it names a winner (§11.3: there is no draw);
      // until then `winner` reads 'pending', and the whole game would show
      // both hands.
      if (game.gameState.winner === 'pending') {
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
