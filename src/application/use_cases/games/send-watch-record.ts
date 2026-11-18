import type { DataErrorSignature, GameWatchConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { requireRegisteredWatcher } from '@application/composable/game-session/access/require-registered-watcher';

/**
 * Resend the whole game, authoritative, to a registered watcher.
 *
 * A watcher asks for this to rebuild its board and its log, as after a
 * reload. The load waits on the game queue so it cannot land in the middle of
 * a step.
 *
 * @param store - Live-game memory.
 * @param connection - Watcher asking for the record.
 * @returns An empty success, or a 404, 403, or 400 envelope.
 */
const sendWatchRecord = async (
  store: GameSessionStore,
  connection: GameWatchConnection,
): Promise<DataErrorSignature<void>> => {
  // Only the creator, on a socket that passed registration.
  const access = requireRegisteredWatcher(store, connection);
  if (!access.success) {
    return access;
  }

  const sent: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // Authoritative, as a watcher's snapshot is: nothing is hidden, and
      // the record has the shape a seat gets, so a reloaded watcher rebuilds
      // the board and the log the same way.
      const record = await store.runner.requestGameRecord(
        connection.gameId,
        access.data.gameMode,
        'authoritative',
      );
      if (!record.result) {
        const failed = await answerFailedRead(
          store,
          connection.gameId,
          access.data.gameMode,
          record,
        );
        return failed;
      }
      connection.send({ payload: record.data, type: 'gameRecord' });
      return { data: undefined, success: true };
    },
  );
  return sent;
};

export { sendWatchRecord };
