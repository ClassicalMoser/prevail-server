import type { DataErrorSignature, GameWatchConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { requireRegisteredWatcher } from '@application/composable/game-session/access/require-registered-watcher';

/**
 * Resend the current authoritative snapshot to a registered watcher.
 *
 * The load waits on the game queue so it cannot land in the middle of a step.
 *
 * @param store - Live-game memory.
 * @param connection - Watcher asking for a resync.
 * @returns An empty success, or a 404, 403, or 400 envelope.
 */
const sendWatchSnapshot = async (
  store: GameSessionStore,
  connection: GameWatchConnection,
): Promise<DataErrorSignature<void>> => {
  // A watcher asks for a resync when its client suspects drift.
  const access = requireRegisteredWatcher(store, connection);
  if (!access.success) {
    return access;
  }

  const sent: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // Authoritative: both seats are bots, so there is no hand to hide. The
      // events are not sent; that is the game record's job.
      const snapshot = await store.runner.requestGameStateSnapshot(
        connection.gameId,
        access.data.gameMode,
        'authoritative',
      );
      if (!snapshot.result) {
        const failed = await answerFailedRead(
          store,
          connection.gameId,
          access.data.gameMode,
          snapshot,
        );
        return failed;
      }
      connection.send({ payload: snapshot.data, type: 'gameSnapshot' });
      return { data: undefined, success: true };
    },
  );
  return sent;
};

export { sendWatchSnapshot };
