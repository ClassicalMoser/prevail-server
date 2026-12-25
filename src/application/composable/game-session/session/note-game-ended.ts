import type { Event } from '@classicalmoser/prevail-rules/domain';
import type { GameSessionStore } from './game-session-store';

/**
 * Record when a hosted game ended, as its game over effect is applied.
 *
 * The engine's event-append hook passes every applied event through here
 * before fan-out. `evictIdleSessions` reads the time to drop a finished game
 * `ENDED_GAME_RETENTION_MS` later, even while a socket is still open on it.
 *
 * @param store - Live-game memory, holding the clock and the ended times.
 * @param gameId - Game the event was appended to.
 * @param event - Authoritative event from the engine.
 */
const noteGameEnded = (
  store: GameSessionStore,
  gameId: string,
  event: Event,
): void => {
  // A game ends exactly once, with the effect that names its winner (there is
  // no draw); every other event leaves it in play.
  if (event.eventType !== 'gameEffect' || event.effectType !== 'gameOver') {
    return;
  }
  // Only a hosted game is tracked, as with activity: an entry for a game the
  // session does not hold would never be swept.
  if (!store.metaByGameId.has(gameId)) {
    return;
  }
  store.endedAtByGameId.set(gameId, store.now());
};

export { noteGameEnded };
