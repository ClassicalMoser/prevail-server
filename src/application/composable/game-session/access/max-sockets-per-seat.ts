/**
 * The most sockets one seat, or one game's watchers, may hold open at once.
 *
 * A player may have the game open in a second tab, or reconnect while the old
 * socket has not closed yet, so one socket per seat is too few. But every
 * open socket is sent every event of the game, so a client that opens sockets
 * in a loop would multiply the server's fan-out work without limit. Four
 * covers the honest cases.
 */
const MAX_SOCKETS_PER_SEAT = 4;

export { MAX_SOCKETS_PER_SEAT };
