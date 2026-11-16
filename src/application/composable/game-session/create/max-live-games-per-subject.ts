/**
 * The most live games one subject may hold in this server's memory at once.
 *
 * Live games are not persisted: each one holds its game, its event streams
 * and its queue in memory until it is evicted. A subject who creates games in
 * a loop would grow that memory without limit. Five leaves room for a player
 * to keep a game going while starting another, and for a builder to try
 * several bot-vs-bot match-ups side by side.
 */
const MAX_LIVE_GAMES_PER_SUBJECT = 5;

export { MAX_LIVE_GAMES_PER_SUBJECT };
