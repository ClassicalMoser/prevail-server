/**
 * How often the server pings every open socket, in milliseconds.
 *
 * A live game is kept for as long as a socket is open on it. A player whose
 * connection drops without closing (a laptop lid shut, a network lost) leaves
 * a socket that never reports a close, so their game would be held until the
 * server restarts. A socket that has not answered one ping by the next is
 * dropped, so such a game is let go within two intervals. Thirty seconds is
 * also well inside the minute a load balancer waits before cutting a quiet
 * connection, so a player thinking over a move is not disconnected.
 */
const SOCKET_HEARTBEAT_INTERVAL_MS = 30_000;

export { SOCKET_HEARTBEAT_INTERVAL_MS };
