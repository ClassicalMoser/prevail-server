import type { GameStorage } from '@classicalmoser/prevail-rules/application';
import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { ForgetsGames } from './forgets-games';
import type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
import { fail, ok, okVoid } from './port-response';

/**
 * In-process {@link GameStorage} keyed by game id.
 *
 * Used by the live game engine until durable game rows exist. Authoritative
 * state is stored as `Game`; a state that is not authoritative is refused.
 *
 * `forgetGame` drops a game when its session is evicted.
 *
 * Each recorded event joins the game's stream and moves its state on, and is
 * then handed to the fan-out hooks: every event to `onEventAppended`, and one
 * that changed the round number also to `onNewRound`.
 *
 * @param hooks - Callbacks fired after an event is recorded (for WS fanout).
 * @returns A GameStorage implementation backed by a Map.
 */
const createInMemoryGameStorage = (
  hooks: InMemoryEnginePortHooks = {},
): GameStorage & ForgetsGames => {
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
    recordEvent: async (gameId, event, gameState) => {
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
      // The event joins the game's stream and its state moves on together, so
      // the record and the state it loads with never disagree.
      games.set(gameId, {
        ...existing,
        events: [...existing.events, event],
        gameState,
      });
      // An event belongs to the round it was applied in; the state it led to
      // may already be the next round's.
      const appliedInRound = existing.gameState.currentRoundState.roundNumber;
      const nextRound = gameState.currentRoundState.roundNumber;
      // Fan out only after the game is stored, so a socket that resyncs on
      // hearing the event reads the game that includes it.
      hooks.onEventAppended?.(gameId, appliedInRound, event);
      // Setup ending, or a round's cleanup, moves the round number on. That
      // event's state is the new round's opening, which sockets reconcile to.
      if (nextRound !== appliedInRound) {
        hooks.onNewRound?.(gameId, nextRound, gameState);
      }
      const response = okVoid();
      return response;
    },
  };
};

export { createInMemoryGameStorage };
