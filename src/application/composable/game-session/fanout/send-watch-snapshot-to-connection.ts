import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { GameWatchConnection } from '@ports';

/**
 * Send a bot-vs-bot watcher the authoritative game: its state, then its event
 * log.
 *
 * Nothing is projected, because both seats are bots and there is no hand to
 * hide. The snapshot restores the board after a reload, and the log (every
 * event so far, oldest first) restores its history. Opening a watch and
 * asking for a resync both send this same pair.
 *
 * @param connection - Open watcher socket.
 * @param authoritative - Full game held by the engine.
 */
const sendWatchSnapshotToConnection = (
  connection: GameWatchConnection,
  authoritative: Game,
): void => {
  connection.send({ payload: authoritative.gameState, type: 'gameSnapshot' });
  // The log follows its snapshot, so the client never folds history onto a
  // board it has not yet replaced.
  connection.send({ payload: authoritative.events, type: 'eventLog' });
};

export { sendWatchSnapshotToConnection };
