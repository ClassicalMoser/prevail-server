import { beatSockets } from './beat-sockets';
import type { HeartbeatLedger, HeartbeatSocket } from './heartbeat-socket';

/** A socket that records each ping and each drop, and reports no events. */
const recordingSocket = (calls: string[]): HeartbeatSocket => {
  const socket: HeartbeatSocket = {
    on: vi.fn<HeartbeatSocket['on']>(),
    ping: () => {
      calls.push('ping');
    },
    terminate: () => {
      calls.push('terminate');
    },
  };
  return socket;
};

describe('beatSockets function', () => {
  it('pings a socket that answered the last ping', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // One socket, marked as having answered.
    const calls: string[] = [];
    const socket = recordingSocket(calls);
    const ledger: HeartbeatLedger = new Map([[socket, true]]);

    beatSockets(ledger);

    // It is asked again, and now owes an answer before the next beat.
    expect(calls).toStrictEqual(['ping']);
    expect(ledger.get(socket)).toBe(false);
  });

  it(
    'drops a socket that never answered the last ping',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // One socket, still owing an answer from the beat before.
      const calls: string[] = [];
      const socket = recordingSocket(calls);
      const ledger: HeartbeatLedger = new Map([[socket, false]]);

      beatSockets(ledger);

      // The connection is cut without another ping, and no longer watched.
      expect(calls).toStrictEqual(['terminate']);
      expect(ledger.has(socket)).toBe(false);
    },
  );
});
