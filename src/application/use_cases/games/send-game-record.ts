import type { DataErrorSignature, GameSeatConnection } from '@ports';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';

/** Not yet implemented; its spec is committed first. */
const sendGameRecord = async (
  _store: GameSessionStore,
  _connection: GameSeatConnection,
): Promise<DataErrorSignature<void>> => {
  throw new Error('sendGameRecord: not implemented');
};

export { sendGameRecord };
