import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { GameWatchConnection } from '@ports';

/**
 * Send a bot-vs-bot watcher the game's current state, authoritative.
 *
 * Nothing is projected, because both seats are bots and there is no hand to
 * hide. This is the cheap catch-up a watcher asks for with
 * `requestGameSnapshot`; the whole game, events included, is the game record.
 *
 * @param connection - Open watcher socket.
 * @param authoritative - Full game held by the engine.
 */
const sendWatchSnapshotToConnection = (
  connection: GameWatchConnection,
  authoritative: Game,
): void => {
  connection.send({ payload: authoritative.gameState, type: 'gameSnapshot' });
};

export { sendWatchSnapshotToConnection };
