import type { DataErrorSignature, GameWatchConnection } from '@ports';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';

/** Not yet implemented; its spec is committed first. */
const sendWatchRecord = async (
  _store: GameSessionStore,
  _connection: GameWatchConnection,
): Promise<DataErrorSignature<void>> => {
  throw new Error('sendWatchRecord: not implemented');
};

export { sendWatchRecord };
