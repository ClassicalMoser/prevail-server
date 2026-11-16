import process from 'node:process';
import type { FastifyInstance } from 'fastify';
import { createApp, readListenAddress } from '@composition';
import { runDetached } from '@utils';

// Read before anything is mounted, so a bad PORT stops the process at once.
const address = readListenAddress(process.env);

/**
 * Stop taking requests and let Fastify close its sockets and hooks, the
 * database pool among them, so the process can end.
 *
 * A deploy or restart sends SIGTERM; closing first ends each request in
 * flight and sends watchers and seats a close frame instead of a dropped
 * connection. Live games are in memory, so they end here either way.
 *
 * @param app - The app this process built and is serving.
 */
const shutDown = async (app: FastifyInstance): Promise<void> => {
  try {
    await app.close();
  } catch (error: unknown) {
    // A failed close still ends the process, but not as a clean exit.
    // oxlint-disable-next-line no-console
    console.error('Shutdown failed', error);
    process.exitCode = 1;
  }
};

/**
 * A signal handler cannot await, so the shutdown runs detached.
 *
 * @param app - The app this process built and is serving.
 * @returns The handler that closes that app.
 */
const onSignalFor = (app: FastifyInstance): (() => void) => {
  const onSignal = (): void => {
    // Bound to this app, so the handler closes the instance that is listening.
    runDetached(async () => {
      await shutDown(app);
    });
  };
  return onSignal;
};

const startServer = async (): Promise<void> => {
  // The app is built here, from this process's environment, rather than when
  // composition is imported; a missing variable stops startup by name.
  const app = await createApp(process.env);
  await app.listen(address);
  // oxlint-disable-next-line no-console
  console.log(`Server is running on ${address.host}:${address.port}.`);
  // Once is enough: a second signal during shutdown should not start another.
  const onSignal = onSignalFor(app);
  process.once('SIGTERM', onSignal);
  process.once('SIGINT', onSignal);
};

await startServer();
