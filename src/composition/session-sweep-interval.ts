/**
 * How often the server looks for live games to evict, in milliseconds.
 *
 * A game is evicted after ten idle minutes with no socket. Sweeping once a
 * minute drops it at most a minute late, and costs one pass over the live
 * games per minute, which is nothing beside the games themselves.
 */
const SESSION_SWEEP_INTERVAL_MS = 60_000;

export { SESSION_SWEEP_INTERVAL_MS };
