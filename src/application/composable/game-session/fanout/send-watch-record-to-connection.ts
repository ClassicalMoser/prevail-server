import { projectGameForVisibility } from '@classicalmoser/prevail-rules/domain';
import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { GameWatchConnection } from '@ports';

/**
 * Send a bot-vs-bot watcher the whole game, authoritative: the opening
 * state, every event so far and the current state.
 *
 * Nothing is hidden, because both seats are bots. The record has the same
 * shape a seat gets, in the authoritative view, so a reloaded watcher
 * rebuilds the board and the log the same way.
 *
 * @param connection - Open watcher socket.
 * @param authoritative - Full game held by the engine.
 */
const sendWatchRecordToConnection = (
  connection: GameWatchConnection,
  authoritative: Game,
): void => {
  connection.send({
    payload: projectGameForVisibility(authoritative, 'authoritative'),
    type: 'gameRecord',
  });
};

export { sendWatchRecordToConnection };
