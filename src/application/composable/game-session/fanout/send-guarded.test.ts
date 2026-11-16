import { gameSessionStore, recordingLogger } from '@testing';
import { sendGuarded } from './send-guarded';

/** A socket's send that throws, as a closed socket's can. */
const throwingSend = (): void => {
  throw new Error('socket closed');
};

describe('sendGuarded function', () => {
  it(
    'logs a socket that throws on send instead of throwing',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A store that records what it logs, and a socket whose send throws.
      const logger = recordingLogger();
      const store = gameSessionStore({ logger });

      // The fan-out goes on: the throw does not escape to the engine's write.
      expect(() => {
        sendGuarded({
          gameId: 'game-1',
          message: 'hello',
          send: throwingSend,
          store,
        });
      }).not.toThrow();
      // The operator's log names the game and the socket's error.
      expect(logger.errors).toHaveLength(1);
      expect(logger.errors[0]).toContain(
        'sendGuarded: a socket on game game-1 threw on send: Error: socket closed',
      );
    },
  );
});
