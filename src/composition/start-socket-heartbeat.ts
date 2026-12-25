import { beatSockets } from './beat-sockets';
import type { HeartbeatLedger, HeartbeatSocket } from './heartbeat-socket';
import { watchSocketHeartbeat } from './watch-socket-heartbeat';

/** The running heartbeat: how a new socket joins it, and how it is stopped. */
interface SocketHeartbeat {
  /** Put a newly upgraded socket under the heartbeat. */
  watch: (socket: HeartbeatSocket) => void;
  /** Stop pinging; called when the app closes. */
  stop: () => void;
}

/**
 * Ping every open socket on a timer, dropping those that stop answering.
 *
 * A live game is never evicted while a socket is open on it, and a connection
 * lost without a close leaves its socket open for good. Composition starts
 * this once at startup, hands `watch` to `registerWs` so every upgraded socket
 * joins, and stops it when the app closes. The timer is unref'd, so a pending
 * beat never keeps the process alive on shutdown by itself.
 *
 * @param input - How often to ping.
 * @returns The call that watches a socket, and the call that stops the timer.
 */
const startSocketHeartbeat = (input: {
  intervalMs: number;
}): SocketHeartbeat => {
  // One ledger for the whole server: every seat and watcher socket, whatever
  // its game.
  const ledger: HeartbeatLedger = new Map();
  const timer = setInterval(() => {
    beatSockets(ledger);
  }, input.intervalMs);
  // Shutdown waits for open sockets and the database pool, not for this timer.
  timer.unref();

  const heartbeat: SocketHeartbeat = {
    stop: () => {
      clearInterval(timer);
    },
    watch: (socket) => {
      watchSocketHeartbeat(ledger, socket);
    },
  };
  return heartbeat;
};

export type { SocketHeartbeat };
export { startSocketHeartbeat };
