import { evictSession } from '../session/evict-session';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Close every room a subject has open.
 *
 * `createRoom` calls this first, so a player has one room at a time: opening
 * another replaces the last, rather than leaving a room listed that its
 * creator is no longer looking at. A socket still open on the old room is
 * closed with it.
 *
 * @param store - Live-game memory.
 * @param subject - Auth subject whose rooms are closed.
 */
const closeRoomsOf = (store: GameSessionStore, subject: string): void => {
  // Eviction deletes the entry being visited, which a Map's iteration allows.
  for (const [gameId, meta] of store.metaByGameId) {
    // Only rooms go: a game the subject is playing is left alone.
    if (meta.kind === 'room' && meta.creatorSubject === subject) {
      evictSession(store, gameId);
    }
  }
};

export { closeRoomsOf };
