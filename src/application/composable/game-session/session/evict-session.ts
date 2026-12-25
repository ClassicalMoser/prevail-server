import type { GameSessionStore } from './game-session-store';

/**
 * Drop one live game from this server's memory.
 *
 * Called by `evictIdleSessions` once a game has had no socket and no activity
 * for the idle limit. Everything the store holds for the game goes: who may
 * open it (meta), its socket sets, its bots, its queue and its activity time. The
 * engine forgets the game, its event streams and its round snapshots. A later
 * socket or request for the game is answered as not found.
 *
 * @param store - Live-game memory.
 * @param gameId - Game to drop.
 */
const evictSession = (store: GameSessionStore, gameId: string): void => {
  // Meta first: with it gone, no new socket or choice is admitted to the game.
  store.metaByGameId.delete(gameId);
  // The socket sets are empty when the sweep evicts; dropping them frees the
  // entries fan-out created.
  store.connections.delete(gameId);
  store.watchers.delete(gameId);
  // A bot plays one side of one game, so the game's bots go with it.
  store.botsByGameId.delete(gameId);
  store.submitQueues.delete(gameId);
  store.lastActivityByGameId.delete(gameId);
  // Games are not persisted, so this is the end of the game's state.
  store.forgetEngineGame(gameId);
};

export { evictSession };
