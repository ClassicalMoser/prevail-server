/**
 * How long a room is kept with its creator's socket closed.
 *
 * A room is open only while its creator is connected. A reload of the page
 * closes the socket and opens another a moment later, so the room is kept for
 * thirty seconds with no socket, unlisted and not joinable, before it is taken
 * as abandoned. A game in play gets ten minutes (`SESSION_IDLE_LIMIT_MS`); a
 * room holds nothing a player would come back to after longer than a reload.
 */
const ROOM_ABANDON_LIMIT_MS = 30 * 1000;

export { ROOM_ABANDON_LIMIT_MS };
