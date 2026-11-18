import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { seatVisibility } from '@application/composable/game-session/access/seat-visibility';
import { requireRegisteredSeat } from '@application/composable/game-session/access/require-registered-seat';

/**
 * Resend the current seat-visible snapshot to an already registered socket.
 *
 * An unregistered socket is rejected so a resync cannot bypass seat auth.
 *
 * @param store - Live-game memory.
 * @param connection - Seat asking for a resync.
 * @returns An empty success, or a 404, 403, or 400 envelope.
 */
const sendGameSnapshot = async (
  store: GameSessionStore,
  connection: GameSeatConnection,
): Promise<DataErrorSignature<void>> => {
  // A seat asks for a resync when its client suspects drift.
  const access = requireRegisteredSeat(store, connection);
  if (!access.success) {
    return access;
  }

  // The load waits on the game queue, as a watcher's resync does, so it cannot
  // land between a choice and the bot turns that follow it and show the seat a
  // state the stream is about to move past.
  const sent: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // The snapshot is projected to the seat's view, so the opponent's hand
      // stays hidden even on a resync. Rules reads and projects it.
      const snapshot = await store.runner.requestGameStateSnapshot(
        connection.gameId,
        access.data.gameMode,
        seatVisibility(connection.side),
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

export { sendGameSnapshot };
