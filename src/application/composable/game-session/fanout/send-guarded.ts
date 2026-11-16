import { describeThrown } from '@utils';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Send one message to one socket, logging a throw instead of passing it on.
 *
 * Fan-out sends the same message to every socket on a seat, or every watcher,
 * in a loop. A socket that throws on send (one closing, or whose transport
 * failed) must not stop the loop, or the sockets after it miss the event and
 * drift until the next snapshot. Fan-out also runs inside the engine's event
 * write, so a throw that escaped would fail the write of a choice already
 * made. The throw is a server fault for the operator, so it is logged.
 *
 * @param input - Live-game memory (for its logger), the game, the socket's send, and the message.
 */
const sendGuarded = <TMessage>(input: {
  store: GameSessionStore;
  gameId: string;
  send: (message: TMessage) => void;
  message: TMessage;
}): void => {
  const { store, gameId, send, message } = input;
  try {
    send(message);
  } catch (error) {
    // The socket stays in its set: its close handler removes it. Until then, each
    // failed send leaves a line naming the game.
    store.logger.error(
      `sendGuarded: a socket on game ${gameId} threw on send: ${describeThrown(error)}`,
    );
  }
};

export { sendGuarded };
