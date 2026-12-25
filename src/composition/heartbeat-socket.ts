/**
 * The part of a `ws` socket the heartbeat uses.
 *
 * `ping` sends a ping frame, which a browser answers with a pong by itself;
 * `terminate` drops the connection at once, without the closing handshake a
 * dead peer would never complete.
 */
interface HeartbeatSocket {
  ping: () => void;
  terminate: () => void;
  on: (event: 'pong' | 'close', listener: () => void) => unknown;
}

/**
 * Every socket the heartbeat is watching, and whether each has answered the
 * last ping sent to it. A socket leaves when it closes or is dropped.
 */
type HeartbeatLedger = Map<HeartbeatSocket, boolean>;

export type { HeartbeatLedger, HeartbeatSocket };
