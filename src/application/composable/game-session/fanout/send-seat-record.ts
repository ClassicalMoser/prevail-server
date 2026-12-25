import type { GameModeName } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature, GameSeatConnection } from '@ports';
import { seatVisibility } from '../access/seat-visibility';
import { answerFailedRead } from '../session/answer-failed-read';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Send one seat socket the whole game in its seat's view, as `gameRecord`.
 *
 * `sendGameRecord` calls this when a client asks to rebuild its board and
 * log, and `joinRoom` for the creator's sockets when their room becomes a
 * game. The caller runs it on the game's queue, so the record cannot land
 * between a choice and what follows it.
 *
 * @param store - Live-game memory.
 * @param connection - The seat socket to send to.
 * @param gameMode - The rules mode the game was created with.
 * @returns An empty success, or the failed read as an envelope.
 */
const sendSeatRecord = async (
  store: GameSessionStore,
  connection: GameSeatConnection,
  gameMode: GameModeName,
): Promise<DataErrorSignature<void>> => {
  // Projected to the seat's view, so the opponent's hand stays hidden in
  // the opening state and the history too.
  const record = await store.runner.requestGameRecord(
    connection.gameId,
    gameMode,
    seatVisibility(connection.side),
  );
  if (!record.result) {
    const failed = answerFailedRead(connection.gameId, record);
    return failed;
  }
  connection.send({ payload: record.data, type: 'gameRecord' });
  const sent: DataErrorSignature<void> = { data: undefined, success: true };
  return sent;
};

export { sendSeatRecord };
