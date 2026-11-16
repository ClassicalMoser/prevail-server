import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import type { GameSessionOutbound } from '@ports';
import { getConnections } from './get-connections';
import { sendGuarded } from './send-guarded';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Send one outbound message to every open socket on a side.
 *
 * @param store - Live-game memory.
 * @param gameId - Game being updated.
 * @param side - Seat that should receive the message.
 * @param message - Projected choice, effect, or snapshot.
 */
const sendToSeat = (input: {
  store: GameSessionStore;
  gameId: string;
  side: PlayerSide;
  message: GameSessionOutbound;
}): void => {
  const { store, gameId, side, message } = input;
  // Registration never evicts an earlier socket on a seat (a reconnect can
  // overlap the old connection), so every match is sent the message.
  for (const connection of getConnections(store, gameId)) {
    if (connection.side === side) {
      // Guarded, so one socket that throws does not keep the message from the
      // others on the seat.
      sendGuarded({ gameId, message, send: connection.send, store });
    }
  }
};

export { sendToSeat };
