import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import { getConnections } from '@application/composable/game-session/fanout/get-connections';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { seatVisibility } from '@application/composable/game-session/access/seat-visibility';
import { requireSeat } from '@application/composable/game-session/access/require-seat';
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
 * The creator of a room is admitted the same way but sent nothing: there is
 * no game until a second player joins, and the record is sent then.
 *
 * @param store - Live-game memory.
 * @param connection - Seat socket that just opened.
 * @returns An empty success, or a 404, 403 or 429 envelope.
 */
const registerSeatConnection = async (
  store: GameSessionStore,
  connection: GameSeatConnection,
): Promise<DataErrorSignature<void>> => {
  // Only a seat's own player may open it: the human against the bot, either
  // player of a game between two, or the creator of a room.
  const access = requireSeat(store, connection);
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
      // A room has no game yet, so there is no record to send: its creator
      // joins the fan-out set and waits there, and `joinRoom` sends the record
      // when a second player arrives. Read inside the queue, where a join also
      // runs, so a socket opening as the room is joined gets the game.
      if (store.metaByGameId.get(connection.gameId)?.kind === 'room') {
        getConnections(store, connection.gameId).add(connection);
        return { data: undefined, success: true };
      }
      // If the bot owes a choice the human is waiting on, play it first so
      // the snapshot the human opens with is not already stale.
      if (meta.kind === 'vsBot' && connection.side === meta.humanSide) {
        await takeBotTurns(store, connection.gameId);
      }
      // Read after the bot turns, in the seat's view, so the opponent's hand
      // stays hidden in the opening state and the history too.
      const afterBots = await store.runner.requestGameRecord(
        connection.gameId,
        meta.gameMode,
        seatVisibility(connection.side),
      );
      if (!afterBots.result) {
        const failed = answerFailedRead(connection.gameId, afterBots);
        return failed;
      }
      // Join the fan-out set before sending, inside the queue, so no event
      // lands between the snapshot and the first streamed message.
      getConnections(store, connection.gameId).add(connection);
      // The whole game in the seat's view, so a reloaded client rebuilds both
      // its board and its log.
      connection.send({ payload: afterBots.data, type: 'gameRecord' });
      return { data: undefined, success: true };
    },
  );
  return registered;
};

export { registerSeatConnection };
