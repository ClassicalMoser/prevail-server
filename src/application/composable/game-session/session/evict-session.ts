import type { GameSessionStore } from './game-session-store';

/**
 * Drop one live game from this server's memory.
 *
 * Called by `evictIdleSessions` once a game has had no socket and no activity
 * for the idle limit, or once a finished game has been kept for its retention
 * time. Any socket still open on the game is closed with the reason, so a
 * player or watcher left on a finished board is told why it went quiet.
 * Everything the store holds for the game goes: who may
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
  // An idle game has no socket by the time it is evicted. A finished game past
  // its retention may: those sockets are closed, so the client stops waiting on
  // a game that is gone and the server stops holding the connection.
  const open = [
    ...(store.connections.get(gameId) ?? []),
    ...(store.watchers.get(gameId) ?? []),
  ];
  // The sets go before the sockets are closed: each close is reported back to
  // the session, which must find nothing left to unregister.
  store.connections.delete(gameId);
  store.watchers.delete(gameId);
  for (const connection of open) {
    connection.close('The game is no longer hosted');
  }
  // A bot plays one side of one game, so the game's bots go with it.
  store.botsByGameId.delete(gameId);
  store.submitQueues.delete(gameId);
  store.lastActivityByGameId.delete(gameId);
  store.endedAtByGameId.delete(gameId);
  // Games are not persisted, so this is the end of the game's state.
  store.forgetEngineGame(gameId);
};

export { evictSession };
