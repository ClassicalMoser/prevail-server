/**
 * How long a finished game is kept after it ends, sockets open or not.
 *
 * A game with a socket open is otherwise never evicted, so a finished game
 * left on screen in a forgotten tab would be held for as long as the tab
 * stayed open, counting against its player's games and the server's. Thirty
 * minutes leaves the players time to look over the final board and open the
 * replay; after that the game is dropped and any socket still on it is closed.
 */
const ENDED_GAME_RETENTION_MS = 30 * 60 * 1000;

export { ENDED_GAME_RETENTION_MS };
