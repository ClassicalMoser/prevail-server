/**
 * How long a room may wait for a second player before it is closed.
 *
 * A room is listed for as long as its creator's socket is open, and a tab
 * left open overnight keeps that socket open. A player joining such a room
 * would start a game against someone who walked away hours ago. After thirty
 * minutes unjoined the room is closed and its creator's socket with it; a
 * creator still at the screen opens another.
 */
const ROOM_WAIT_LIMIT_MS = 30 * 60 * 1000;

export { ROOM_WAIT_LIMIT_MS };
