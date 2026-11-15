/** Where the server accepts connections. */
interface ListenAddress {
  host: string;
  port: number;
}

/** Port when `PORT` is unset, so a bare `pnpm start` runs for a developer. */
const DEFAULT_PORT = 3000;

/**
 * Host when `HOST` is unset: this machine only, as Fastify itself defaults.
 * A container sets `HOST=0.0.0.0` so connections from outside reach it.
 */
const DEFAULT_HOST = '127.0.0.1';

/**
 * Read the host and port to listen on.
 *
 * A malformed `PORT` fails startup naming the variable, rather than reaching
 * Fastify as `NaN`.
 *
 * @param env - The process environment.
 * @returns The host and port.
 */
const readListenAddress = (
  env: Readonly<Record<string, string | undefined>>,
): ListenAddress => {
  const rawPort = env.PORT;
  const port = rawPort === undefined ? DEFAULT_PORT : Number(rawPort);
  // A whole number in the TCP range; anything else is a typo in deployment.
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be a whole number from 1 to 65535');
  }
  const address: ListenAddress = { host: env.HOST ?? DEFAULT_HOST, port };
  return address;
};

export type { ListenAddress };
export { readListenAddress };
