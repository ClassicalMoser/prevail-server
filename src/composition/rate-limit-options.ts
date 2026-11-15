import type { RateLimitPluginOptions } from '@fastify/rate-limit';

/**
 * Requests one client address may make in a minute, across every HTTP route
 * and socket upgrade.
 *
 * A player browsing the catalog, saving an army and playing a game makes a
 * few requests a minute; 300 leaves that far from the limit while stopping one
 * client from keeping the server's renders, queries and games busy for
 * everyone else.
 */
const HTTP_RATE_LIMIT_PER_MINUTE = 300;

/**
 * Settings for `@fastify/rate-limit`: a fixed allowance per client address
 * per minute, answered with 429 once spent.
 *
 * Keyed by address, not by subject, because the limit has to hold before a
 * token is verified: verification itself is work an anonymous flood could
 * otherwise force.
 *
 * @param max - Requests allowed per minute; tests pass a small number.
 * @returns The plugin options.
 */
const createRateLimitOptions = (
  max: number = HTTP_RATE_LIMIT_PER_MINUTE,
): RateLimitPluginOptions => {
  const options: RateLimitPluginOptions = { max, timeWindow: '1 minute' };
  return options;
};

export { createRateLimitOptions };
