import type { DataErrorSignature, GameWatchConnection } from '@ports';
import { getWatchers } from '@application/composable/game-session/fanout/get-watchers';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { answerFailedRead } from '@application/composable/game-session/session/answer-failed-read';
import { requireBotVsBotSession } from '@application/composable/game-session/access/require-bot-vs-bot-session';
import { tooManySocketsFailure } from '@application/composable/game-session/access/too-many-sockets-failure';

// TODO(wrong): the watcher opens with the authoritative game record (opening
// state, events and current state), not a bare snapshot; the order holds.
/**
 * Admit the creator's bot-vs-bot socket and send its opening snapshot.
 *
 * Auth is checked before the socket joins the watcher set. The join and the
 * snapshot run on the game queue, so a step in progress finishes first and
 * the snapshot is the first outbound message. The snapshot is authoritative:
 * both seats are bots, and there is no hand to hide from the watcher.
 *
 * @param store - Live-game memory.
 * @param connection - Watcher socket that just opened.
 * @returns An empty success, or a 404, 403 or 429 envelope.
 */
const registerWatchConnection = async (
  store: GameSessionStore,
  connection: GameWatchConnection,
): Promise<DataErrorSignature<void>> => {
  // Policy: only the creator may watch.
  const access = requireBotVsBotSession(
    store,
    connection.subject,
    connection.gameId,
  );
  if (!access.success) {
    return access;
  }

  const registered: DataErrorSignature<void> = await enqueue(
    store,
    connection.gameId,
    async (): Promise<DataErrorSignature<void>> => {
      // A game's watchers hold at most MAX_SOCKETS_PER_SEAT sockets, as a seat
      // does. Counted inside the queue, where the join happens, so two sockets
      // opening at once cannot both slip under the cap.
      const crowded = tooManySocketsFailure(
        getWatchers(store, connection.gameId).size,
      );
      if (crowded !== undefined) {
        return crowded;
      }
      // Authoritative: both seats are bots, so there is no hand to hide.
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
      // Join and snapshot inside the queue so no event lands between them.
      getWatchers(store, connection.gameId).add(connection);
      connection.send({ payload: record.data, type: 'gameRecord' });
      return { data: undefined, success: true };
    },
  );
  return registered;
};

export { registerWatchConnection };
