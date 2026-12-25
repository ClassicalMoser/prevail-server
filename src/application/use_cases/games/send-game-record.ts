import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { sendSeatRecord } from '@application/composable/game-session/fanout/send-seat-record';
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
 * @returns An empty success (also for a room, with nothing sent), or a 404, 403 or 400 envelope.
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
  // A room has no game to send until a second player joins, and the record
  // is sent, unasked, when one does. A client asks as soon as it connects, so
  // the request is not a fault: it is answered with nothing, not a refusal
  // the player would read as their choice being rejected.
  if (access.data.kind === 'room') {
    const nothingYet: DataErrorSignature<void> = {
      data: undefined,
      success: true,
    };
    return nothingYet;
  }

  // Loaded on the game queue, as a resync is, so the record cannot land
  // between a choice and the bot turns that follow it.
  const sent: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // The record is read and projected for this seat by the same call that
      // sends a room's creator their game when it starts.
      const record = await sendSeatRecord(
        store,
        connection,
        access.data.gameMode,
      );
      return record;
    },
  );
  return sent;
};

export { sendGameRecord };
