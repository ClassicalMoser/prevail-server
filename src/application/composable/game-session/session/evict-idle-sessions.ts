import { evictSession } from './evict-session';
import { ENDED_GAME_RETENTION_MS } from './ended-game-retention';
import type { GameSessionStore } from './game-session-store';
import { ROOM_ABANDON_LIMIT_MS } from '../room/room-abandon-limit';
import { ROOM_WAIT_LIMIT_MS } from '../room/room-wait-limit';
import { SESSION_IDLE_LIMIT_MS } from './session-idle-limit';

/**
 * Evict every live game idle for `SESSION_IDLE_LIMIT_MS` with no socket open,
 * and every finished game kept for `ENDED_GAME_RETENTION_MS`. A room goes
 * sooner: `ROOM_ABANDON_LIMIT_MS` after its creator's socket closed, or once it
 * has waited `ROOM_WAIT_LIMIT_MS` for a second player, socket open or not.
 *
 * Composition runs this on a timer. Games are held in memory only, so without
 * it every game ever created stays until the server restarts. A game with a
 * socket open is kept however long it has been quiet: a player at the board
 * thinking is not abandoning it. That holds only while the game is in play: a
 * finished game is dropped once its retention is up, open sockets or not, so
 * a final board left on screen does not hold the game for good.
 *
 * @param store - Live-game memory, holding the clock and the activity times.
 */
const evictIdleSessions = (store: GameSessionStore): void => {
  const now = store.now();
  // Eviction deletes the entry being visited, which a Map's iteration allows.
  for (const [gameId, meta] of store.metaByGameId) {
    // A room that has waited its limit is closed even with its creator still
    // connected, so a tab left open does not keep it listed for a player who
    // would join a game against nobody.
    if (meta.kind === 'room' && now - meta.createdAt >= ROOM_WAIT_LIMIT_MS) {
      evictSession(store, gameId);
      continue;
    }

    // A finished game has had its time to be looked over and replayed; it goes
    // even with a socket open, and `evictSession` closes that socket.
    const endedAt = store.endedAtByGameId.get(gameId);
    if (endedAt !== undefined && now - endedAt >= ENDED_GAME_RETENTION_MS) {
      evictSession(store, gameId);
      continue;
    }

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
    // A game in play is kept ten minutes for its player to come back. A room
    // holds no game, only a place in the list, so it is kept just long enough
    // for its creator to reload the page.
    const idleLimit =
      meta.kind === 'room' ? ROOM_ABANDON_LIMIT_MS : SESSION_IDLE_LIMIT_MS;
    if (now - lastActive >= idleLimit) {
      evictSession(store, gameId);
    }
  }
};

export { evictIdleSessions };
