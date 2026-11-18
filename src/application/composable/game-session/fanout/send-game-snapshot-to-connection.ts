import {
  projectEventForVisibility,
  projectGameStateForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { GameSeatConnection } from '@ports';

/**
 * Send the seat-visible projection of an authoritative game.
 *
 * White connections receive `whiteSeen`. Black connections receive `blackSeen`.
 * The authoritative record is not sent on the wire.
 *
 * The snapshot is followed by `eventLog`: every event of the game so far,
 * oldest first, each projected for the seat as it was when sent live. The
 * snapshot restores the board after a reload; the log restores its history.
 *
 * @param connection - Open seat socket.
 * @param authoritative - Full game held by the engine.
 */
const sendGameSnapshotToConnection = (
  connection: GameSeatConnection,
  authoritative: Game,
): void => {
  // The seat is fixed by the socket path, so a client can only ask for its own view.
  const visibility = connection.side === 'white' ? 'whiteSeen' : 'blackSeen';
  connection.send({
    payload: projectGameStateForVisibility(authoritative.gameState, visibility),
    type: 'gameSnapshot',
  });
  // Projected one by one, as each event was when it went out live, so the
  // opponent's chosen card stays hidden in the history too.
  connection.send({
    payload: authoritative.events.map((event) =>
      projectEventForVisibility(event, connection.side),
    ),
    type: 'eventLog',
  });
};

export { sendGameSnapshotToConnection };
