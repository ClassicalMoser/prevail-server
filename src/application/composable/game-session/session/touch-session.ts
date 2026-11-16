import type { GameSessionStore } from './game-session-store';

/**
 * Record now as the last activity on a live game.
 *
 * Eviction drops a game idle for `SESSION_IDLE_LIMIT_MS` with no socket open.
 * Every job on the game's queue, the game's creation, and each socket closing
 * count as activity, so the idle time runs from the last of them.
 *
 * @param store - Live-game memory, holding the clock and the activity times.
 * @param gameId - Game something just happened on.
 */
const touchSession = (store: GameSessionStore, gameId: string): void => {
  // Only a hosted game is tracked. A socket can name any id, and an entry for a
  // game that does not exist would never be swept.
  if (!store.metaByGameId.has(gameId)) {
    return;
  }
  store.lastActivityByGameId.set(gameId, store.now());
};

export { touchSession };
