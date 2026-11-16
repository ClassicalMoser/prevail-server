import type { GameSeatConnection } from '@ports';
import { getConnections } from '@application/composable/game-session/fanout/get-connections';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { touchSession } from '@application/composable/game-session/session/touch-session';

/**
 * Drop a closed socket from the game's connection set.
 *
 * @param store - Live-game memory.
 * @param connection - Seat that closed.
 */
const unregisterSeatConnection = (
  store: GameSessionStore,
  connection: GameSeatConnection,
): void => {
  // A closed socket must stop receiving the stream, so fan-out does not send to
  // a dead connection.
  getConnections(store, connection.gameId).delete(connection);
  // A close counts as activity, so a game whose last socket just left gets its
  // full idle time for the player to reconnect before it is evicted.
  touchSession(store, connection.gameId);
};

export { unregisterSeatConnection };
