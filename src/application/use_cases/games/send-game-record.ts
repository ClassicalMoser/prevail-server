import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { seatVisibility } from '@application/composable/game-session/access/seat-visibility';
import { requireRegisteredSeat } from '@application/composable/game-session/access/require-registered-seat';

/**
 * Resend the whole game, in the seat's view, to an already registered socket.
 *
 * A client asks for this to rebuild its board and its log, as after a reload;
 * `requestGameSnapshot` is the cheaper catch-up when only the state is
 * needed. An unregistered socket is rejected so the request cannot bypass
 * seat auth.
 *
 * @param store - Live-game memory.
 * @param connection - Seat asking for the record.
 * @returns An empty success, or a 404, 403, or 400 envelope.
 */
const sendGameRecord = async (
  store: GameSessionStore,
  connection: GameSeatConnection,
): Promise<DataErrorSignature<void>> => {
  // The same check as a resync: only the seat's owner, on a registered socket.
  const access = requireRegisteredSeat(store, connection);
  if (!access.success) {
    return access;
  }

  // Loaded on the game queue, as a resync is, so the record cannot land
  // between a choice and the bot turns that follow it.
  const sent: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // Projected to the seat's view, so the opponent's hand stays hidden in
      // the opening state and the history too.
      const record = await store.runner.requestGameRecord(
        connection.gameId,
        access.data.gameMode,
        seatVisibility(connection.side),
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

export { sendGameRecord };
