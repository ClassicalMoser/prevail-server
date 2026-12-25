import type { HeartbeatLedger } from './heartbeat-socket';

/**
 * Ping every watched socket, and drop each that never answered the last ping.
 *
 * `startSocketHeartbeat` runs this once an interval. A dropped socket reports
 * a close like any other, so its route takes it out of its game's fan-out set
 * and the game can then be evicted as idle.
 *
 * @param ledger - The sockets under the heartbeat.
 */
const beatSockets = (ledger: HeartbeatLedger): void => {
  // Deleting the entry being visited is allowed by a Map's iteration.
  for (const [socket, answered] of ledger) {
    if (answered) {
      // Still there at the last ping: ask again, and expect the answer before
      // the next beat.
      ledger.set(socket, false);
      socket.ping();
    } else {
      // A whole interval passed with no pong: the peer is gone without having
      // closed. Forget it first, so a close reported late finds nothing to do.
      ledger.delete(socket);
      socket.terminate();
    }
  }
};

export { beatSockets };
