import { evictSession } from './evict-session';
import type { GameSessionStore } from './game-session-store';
import { SESSION_IDLE_LIMIT_MS } from './session-idle-limit';

/**
 * Evict every live game idle for `SESSION_IDLE_LIMIT_MS` with no socket open.
 *
 * Composition runs this on a timer. Games are held in memory only, so without
 * it every game ever created stays until the server restarts. A game with a
 * socket open is kept however long it has been quiet: a player at the board
 * thinking is not abandoning it.
 *
 * @param store - Live-game memory, holding the clock and the activity times.
 */
const evictIdleSessions = (store: GameSessionStore): void => {
  const now = store.now();
  // Eviction deletes the entry being visited, which a Map's iteration allows.
  for (const gameId of store.metaByGameId.keys()) {
    // Any socket on a seat or watching keeps the game.
    const sockets =
      (store.connections.get(gameId)?.size ?? 0) +
      (store.watchers.get(gameId)?.size ?? 0);
    if (sockets > 0) {
      continue;
    }
    // A hosted game with no recorded activity starts its idle time now, rather
    // than being evicted on a time it never had.
    const lastActive = store.lastActivityByGameId.get(gameId);
    if (lastActive === undefined) {
      store.lastActivityByGameId.set(gameId, now);
      continue;
    }
    if (now - lastActive >= SESSION_IDLE_LIMIT_MS) {
      evictSession(store, gameId);
    }
  }
};

export { evictIdleSessions };
