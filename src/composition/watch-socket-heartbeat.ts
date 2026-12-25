import type { HeartbeatLedger, HeartbeatSocket } from './heartbeat-socket';

/**
 * Put one newly upgraded socket under the heartbeat.
 *
 * `mountWsRoute` calls this for every socket as it upgrades, before the token
 * is checked, so a client that stalls during admission is watched too. From
 * then on `beatSockets` pings it once an interval and drops it when a ping
 * goes unanswered.
 *
 * @param ledger - The sockets under the heartbeat.
 * @param socket - The socket that has just upgraded.
 */
const watchSocketHeartbeat = (
  ledger: HeartbeatLedger,
  socket: HeartbeatSocket,
): void => {
  // A socket that has just completed its upgrade is plainly there, so it
  // starts as answered and gets a full interval before its first ping is due.
  ledger.set(socket, true);

  // A pong is the peer answering the last ping: the player or watcher is
  // still connected. A socket already dropped is not put back by a late pong.
  socket.on('pong', () => {
    if (ledger.has(socket)) {
      ledger.set(socket, true);
    }
  });

  // A closed socket is forgotten, so the ledger holds only open sockets and
  // does not grow with every player who has ever connected.
  socket.on('close', () => {
    ledger.delete(socket);
  });
};

export { watchSocketHeartbeat };
