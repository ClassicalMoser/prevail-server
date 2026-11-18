import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import { getConnections } from '@application/composable/game-session/fanout/get-connections';
import { gameNotFound } from '@application/composable/game-session/access/game-not-found';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { loadAuthoritativeGame } from '@application/composable/game-session/session/load-authoritative-game';
import { requireVsBotSeat } from '@application/composable/game-session/access/require-vs-bot-seat';
import { sendGameRecordToConnection } from '@application/composable/game-session/fanout/send-game-record-to-connection';
import { takeBotTurns } from '@application/composable/game-session/bot/take-bot-turns';
import { tooManySocketsFailure } from '@application/composable/game-session/access/too-many-sockets-failure';

// TODO(wrong): the seat opens with its game record now (opening state,
// events and current state, in its view), not a snapshot; the order holds.
/**
 * Admit a seat socket and send its opening snapshot.
 *
 * Auth is checked before the connection joins the fan-out set. Work waits on
 * the game queue, and bot turns for the human's side run first, so the first
 * outbound message is the snapshot after those turns.
 *
 * @param store - Live-game memory.
 * @param connection - Seat socket that just opened.
 * @returns An empty success, or a 404, 403 or 429 envelope.
 */
const registerSeatConnection = async (
  store: GameSessionStore,
  connection: GameSeatConnection,
): Promise<DataErrorSignature<void>> => {
  // Only the human who made the game may open their own seat.
  const access = requireVsBotSeat(store, connection);
  if (!access.success) {
    return access;
  }
  const meta = access.data;

  const registered: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // A seat holds at most MAX_SOCKETS_PER_SEAT sockets, so one client cannot
      // multiply the fan-out. Counted inside the queue, where the join happens,
      // so two sockets opening at once cannot both slip under the cap.
      const openOnSeat = [...getConnections(store, connection.gameId)].filter(
        (open) => open.side === connection.side,
      ).length;
      const crowded = tooManySocketsFailure(openOnSeat);
      if (crowded !== undefined) {
        return crowded;
      }
      // If the bot owes a choice the human is waiting on, play it first so
      // the snapshot the human opens with is not already stale.
      if (connection.side === meta.humanSide) {
        await takeBotTurns(store, connection.gameId);
      }
      const afterBots = await loadAuthoritativeGame(
        store,
        connection.gameId,
        meta.gameMode,
      );
      if (afterBots === undefined) {
        const missing = gameNotFound();
        return missing;
      }
      // Join the fan-out set before sending, inside the queue, so no event
      // lands between the snapshot and the first streamed message.
      getConnections(store, connection.gameId).add(connection);
      // The whole game in the seat's view, so a reloaded client rebuilds both
      // its board and its log.
      sendGameRecordToConnection(connection, afterBots);
      return { data: undefined, success: true };
    },
  );
  return registered;
};

export { registerSeatConnection };
