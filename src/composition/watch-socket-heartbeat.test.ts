import type { HeartbeatLedger, HeartbeatSocket } from './heartbeat-socket';
import { watchSocketHeartbeat } from './watch-socket-heartbeat';

/** A socket whose pong and close a test fires by hand. */
const firingSocket = (): {
  socket: HeartbeatSocket;
  fire: (event: 'pong' | 'close') => void;
} => {
  // The listeners watchSocketHeartbeat registers, kept so a test can call them.
  const listeners: Record<'pong' | 'close', (() => void)[]> = {
    close: [],
    pong: [],
  };
  const socket: HeartbeatSocket = {
    on: (event, listener) => listeners[event].push(listener),
    ping: vi.fn<() => void>(),
    terminate: vi.fn<() => void>(),
  };
  return {
    fire: (event) => {
      listeners[event].forEach((listener) => {
        listener();
      });
    },
    socket,
  };
};

describe('watchSocketHeartbeat function', () => {
  it('starts a new socket as answered', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const ledger: HeartbeatLedger = new Map();
    const { socket } = firingSocket();

    watchSocketHeartbeat(ledger, socket);

    // A socket that just upgraded is not dropped at the next beat.
    expect(ledger.get(socket)).toBe(true);
  });

  it('marks a socket answered when its pong arrives', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A watched socket that has been pinged and owes an answer.
    const ledger: HeartbeatLedger = new Map();
    const { socket, fire } = firingSocket();
    watchSocketHeartbeat(ledger, socket);
    ledger.set(socket, false);

    fire('pong');

    expect(ledger.get(socket)).toBe(true);
  });

  it('forgets a socket when it closes', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const ledger: HeartbeatLedger = new Map();
    const { socket, fire } = firingSocket();
    watchSocketHeartbeat(ledger, socket);

    fire('close');

    // A closed socket is not held, so the ledger does not grow.
    expect(ledger.size).toBe(0);
  });

  it(
    'leaves a dropped socket forgotten when a late pong arrives',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The heartbeat has already dropped this socket for not answering.
      const ledger: HeartbeatLedger = new Map();
      const { socket, fire } = firingSocket();
      watchSocketHeartbeat(ledger, socket);
      ledger.delete(socket);

      fire('pong');

      expect(ledger.has(socket)).toBe(false);
    },
  );
});
