import { projectGameForVisibility } from '@classicalmoser/prevail-rules/domain';
import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { GameSeatConnection } from '@ports';

/**
 * Send a seat the whole game in its own view: the opening state, every event
 * so far and the current state, with no armies.
 *
 * A reloaded client rebuilds both the board and the log from it: replaying
 * the events from the opening state gives every state the seat has seen.
 * The armies are left out because an army lists its hand, which the
 * opponent must not see; rules projects everything else for the seat.
 *
 * @param connection - Open seat socket.
 * @param authoritative - Full game held by the engine.
 */
const sendGameRecordToConnection = (
  connection: GameSeatConnection,
  authoritative: Game,
): void => {
  // The seat is fixed by the socket path, so a client can only ask for its own view.
  const visibility = connection.side === 'white' ? 'whiteSeen' : 'blackSeen';
  connection.send({
    payload: projectGameForVisibility(authoritative, visibility),
    type: 'gameRecord',
  });
};

export { sendGameRecordToConnection };
