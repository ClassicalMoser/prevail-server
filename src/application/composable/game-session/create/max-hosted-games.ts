/**
 * The most live games and waiting rooms this server holds in memory at once,
 * whoever they belong to.
 *
 * `MAX_LIVE_GAMES_PER_SUBJECT` bounds what one subject can hold, but not how
 * many subjects there are: enough players each within their own limit would
 * still grow the server's memory until it fell over, taking every game in play
 * with it. Past this many, a new game is refused and the games already hosted
 * are left to finish.
 *
 * Five hundred is a placeholder, chosen to be far above what the server is
 * expected to host and far below what a 1 GB instance could hold. It has not
 * been measured against what a game costs in memory.
 */
const MAX_HOSTED_GAMES = 500;

export { MAX_HOSTED_GAMES };
