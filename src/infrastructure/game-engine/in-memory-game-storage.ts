import type { GameStorage } from '@classicalmoser/prevail-rules/application';
import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { ForgetsGames } from './forgets-games';
import { fail, ok, okVoid } from './port-response';

/**
 * In-process {@link GameStorage} keyed by game id.
 *
 * Used by the live game engine until durable game rows exist. Authoritative
 * state is stored as `Game`; a state that is not authoritative is refused.
 *
 * `forgetGame` drops a game when its session is evicted.
 *
 * @returns A GameStorage implementation backed by a Map.
 */
const createInMemoryGameStorage = (): GameStorage & ForgetsGames => {
  const games = new Map<string, Game>();

  return {
    // An evicted game is gone: a later load reads it as never stored.
    forgetGame: (gameId) => {
      games.delete(gameId);
    },
    getGame: async (gameId, gameMode) => {
      const game = games.get(gameId);
      // An unknown id answers with nothing, which the caller reads as 'no such game'.
      if (game === undefined) {
        return;
      }
      // A stored game is only handed back to a caller asking for its own mode.
      if (game.gameMode !== gameMode) {
        const response = fail('Game mode mismatch');
        return response;
      }
      const response = ok(game);
      return response;
    },
    saveNewGame: async (game) => {
      // A game id is created once; a second save would replace a game in play.
      if (games.has(game.id)) {
        const response = fail('Game already exists');
        return response;
      }
      games.set(game.id, game);
      const response = okVoid();
      return response;
    },
    updateGameState: async (gameId, gameState) => {
      const existing = games.get(gameId);
      if (existing === undefined) {
        const response = fail('Game not found');
        return response;
      }
      // A seen (per-player) view must never overwrite the full authoritative state.
      if (gameState.visibility !== 'authoritative') {
        const response = fail('Only authoritative game state is stored');
        return response;
      }
      games.set(gameId, { ...existing, gameState });
      const response = okVoid();
      return response;
    },
  };
};

export { createInMemoryGameStorage };
