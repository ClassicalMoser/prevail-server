import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { gameNotFound } from '@application/composable/game-session/access/game-not-found';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { loadAuthoritativeGame } from '@application/composable/game-session/session/load-authoritative-game';
import { requireRegisteredSeat } from '@application/composable/game-session/access/require-registered-seat';
import { sendGameRecordToConnection } from '@application/composable/game-session/fanout/send-game-record-to-connection';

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
      const authoritative = await loadAuthoritativeGame(
        store,
        connection.gameId,
        access.data.gameMode,
      );
      if (authoritative === undefined) {
        const missing = gameNotFound();
        return missing;
      }
      // Projected to the seat's view, so the opponent's hand stays hidden in
      // the opening state and the history too.
      sendGameRecordToConnection(connection, authoritative);
      return { data: undefined, success: true };
    },
  );
  return sent;
};

export { sendGameRecord };
