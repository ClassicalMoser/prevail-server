/**
 * How long a live game may sit idle, with no socket open, before it is evicted.
 *
 * Live games are held in memory and never persisted, so a game nobody comes
 * back to would stay until the server restarts. Ten minutes covers a player
 * whose connection dropped, or who reloaded the page, reconnecting to their
 * game; past that the game is treated as abandoned and dropped.
 */
const SESSION_IDLE_LIMIT_MS = 10 * 60 * 1000;

export { SESSION_IDLE_LIMIT_MS };
