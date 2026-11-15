import process from 'node:process';
import { app, configureApp, readListenAddress } from '@composition';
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
 */
const shutDown = async (): Promise<void> => {
  try {
    await app.close();
  } catch (error: unknown) {
    // A failed close still ends the process, but not as a clean exit.
    // oxlint-disable-next-line no-console
    console.error('Shutdown failed', error);
    process.exitCode = 1;
  }
};

/** A signal handler cannot await, so the shutdown runs detached. */
const onSignal = (): void => {
  runDetached(shutDown);
};

const startServer = async (): Promise<void> => {
  await configureApp();
  await app.listen(address);
  // oxlint-disable-next-line no-console
  console.log(`Server is running on ${address.host}:${address.port}.`);
  // Once is enough: a second signal during shutdown should not start another.
  process.once('SIGTERM', onSignal);
  process.once('SIGINT', onSignal);
};

await startServer();
