import FastifyInstance from 'fastify';
import type { FastifyInstance as FastifyApp } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { createRoutes, createWsRoutes } from '@interface';
import type {
  AssetStorage,
  AuthPort,
  LoggerPort,
  RouteRegistry,
  StoragePort,
  UseCasesPort,
  WsRouteRegistry,
} from '@ports';
import process from 'node:process';
import type { S3Client } from '@aws-sdk/client-s3';
import {
  createR2Client,
  createAssetStorage,
  createCommandCardRendererAdapter,
  createConcurrencyLimit,
  createAuthInfrastructure,
  createDbRoot,
  createUnitCardRendererAdapter,
} from '@infrastructure';
import { createGameSessionUseCases, createUseCasesRoot } from '@application';
import type { GameSessionRuntime } from '@application';
import { registerHttp } from './register-http';
import { registerWs } from './register-ws';
import { createCorsOptions } from './cors-options';
import { createFanoutEnginePorts } from './create-fanout-engine-ports';
import { createLoggerOptions } from './logger-options';
import { createRateLimitOptions } from './rate-limit-options';
import { readAllowedMediaOrigin } from './read-allowed-media-origin';
import { readClientOrigins } from './read-client-origins';
import { readTrustProxy } from './read-trust-proxy';
import { requireEnv } from './require-env';
import { resolveCardRendererAssetsDir } from './resolve-card-renderer-assets-dir';
import { SESSION_SWEEP_INTERVAL_MS } from './session-sweep-interval';
import { SOCKET_HEARTBEAT_INTERVAL_MS } from './socket-heartbeat-interval';
import { startIdleSessionSweep } from './start-idle-session-sweep';
import { startSocketHeartbeat } from './start-socket-heartbeat';
import type { SocketHeartbeat } from './start-socket-heartbeat';

/** The environment the server is configured from: `process.env` in `main.ts`. */
type AppEnv = Readonly<Record<string, string | undefined>>;

/** The settings read from the environment before any adapter is built. */
interface AppSettings {
  connectionString: string;
  auth0Domain: string;
  auth0Audience: string;
  clientOrigins: readonly string[];
  allowedMediaOrigin: string;
  cardRendererAssetsDir: string;
}

/** What the interface layer mounts: the HTTP routes and the socket routes. */
interface AppRoutes {
  routes: RouteRegistry;
  wsRoutes: WsRouteRegistry;
}

/** The R2 store, and the client under it that shutdown must release. */
interface R2Assets {
  assetStorage: AssetStorage;
  r2Client: S3Client;
}

/** The use cases the routes call: HTTP's root, and the live-game session. */
interface AppUseCases {
  useCases: UseCasesPort;
  // The runtime, not just the port: composition also drives its idle sweep.
  gameSessionUseCases: GameSessionRuntime;
}

/**
 * Present Fastify's logger as the `LoggerPort` inner layers take.
 *
 * @param app - The Fastify instance whose log stream is shared.
 * @returns A logger that writes through `app.log`.
 */
const toLoggerPort = (app: FastifyApp): LoggerPort => {
  // Inner layers log through this port, so every layer shares Fastify's one
  // log stream and format.
  const logger: LoggerPort = {
    info: (message: string): void => app.log.info(message),
    warn: (message: string): void => app.log.warn(message),
    error: (message: string): void => app.log.error(message),
  };
  return logger;
};

/**
 * Read the settings the server needs before building anything with them.
 *
 * @param env - The environment to read.
 * @returns The validated settings; throws naming the first missing variable.
 */
const readAppSettings = (env: AppEnv): AppSettings => {
  // Startup fails here, naming the variable, if anything the server needs is unset.
  const connectionString = requireEnv(env, 'DB_CONNECTION_STRING');
  const auth0Domain = requireEnv(env, 'AUTH0_DOMAIN');
  const auth0Audience = requireEnv(env, 'AUTH0_AUDIENCE');
  const clientOrigins = readClientOrigins(env.CLIENT_ORIGINS, env.NODE_ENV);
  const allowedMediaOrigin = readAllowedMediaOrigin(env);
  // The current directory is read when the app is built, not when this
  // module is imported, so the default templates path follows the process.
  const cardRendererAssetsDir = resolveCardRendererAssetsDir(
    env.CARD_RENDERER_ASSETS_DIR,
    process.cwd(),
  );
  const settings: AppSettings = {
    connectionString,
    auth0Domain,
    auth0Audience,
    clientOrigins,
    allowedMediaOrigin,
    cardRendererAssetsDir,
  };
  return settings;
};

/**
 * Build the R2-backed store for card images and print files.
 *
 * @param env - The environment holding the R2 endpoint, keys and bucket.
 * @param logger - Receives R2's error behind a failed upload.
 * @returns The asset storage the card use cases publish through.
 * The client is returned beside it so `createApp` can release it on close.
 */
const createR2AssetStorage = (env: AppEnv, logger: LoggerPort): R2Assets => {
  // Card images and print files live in Cloudflare R2, which speaks the S3 API.
  const r2Client = createR2Client({
    endpoint: requireEnv(env, 'R2_S3_ENDPOINT'),
    accessKeyId: requireEnv(env, 'R2_ACCESS_KEY_ID'),
    secretAccessKey: requireEnv(env, 'R2_SECRET_ACCESS_KEY'),
  });

  const assetStorage = createAssetStorage({
    bucket: requireEnv(env, 'R2_BUCKET'),
    client: r2Client,
    logger,
  });
  const r2Assets: R2Assets = { assetStorage, r2Client };
  return r2Assets;
};

/**
 * Wire the use cases: live games over the fan-out engine ports, and the card,
 * army and catalog use cases over storage, the renderers and R2.
 *
 * @param settings - Where the card templates live, and the one origin unit
 * artwork may be fetched from.
 * @param dbRoot - The one storage every use case reads and writes.
 * @param assetStorage - Where rendered cards are published.
 * @param logger - The shared log stream.
 * @returns The use cases HTTP routes call, and the session the sockets call.
 */
const createAppUseCases = (
  settings: AppSettings,
  dbRoot: StoragePort,
  assetStorage: AssetStorage,
  logger: LoggerPort,
): AppUseCases => {
  // Live games write through engine ports that fan each write out to sockets.
  // The session does not exist until its use cases are built, so the session is
  // bound to the ports after. A round snapshot that fails to send is logged
  // through the same logger as every other layer.
  // TODO(wrong): no round snapshot is sent any more, so the ports take no
  // logger; each socket's events alone keep it exact.
  const { enginePorts, bindSession } = createFanoutEnginePorts();

  const gameSessionUseCases = createGameSessionUseCases({
    enginePorts,
    // An evicted session's game, streams and snapshots leave the engine too.
    forgetEngineGame: enginePorts.forgetGame,
    logger,
    ownedArmyStorage: dbRoot.ownedArmyStorage,
  });
  bindSession(gameSessionUseCases);

  // Each Typst compile is its own process holding a whole card in memory. Two at
  // once keeps a small host responsive while authors preview and a publish
  // renders every asset of a card; further renders wait their turn.
  const MAX_CONCURRENT_TYPST_COMPILES = 2;

  // One limit for both renderers, so unit and command cards share the cap
  // rather than each getting their own.
  const typstCompileLimit = createConcurrencyLimit(
    MAX_CONCURRENT_TYPST_COMPILES,
  );

  const useCases: UseCasesPort = createUseCasesRoot({
    storagePort: dbRoot,
    commandCardRenderer: createCommandCardRendererAdapter({
      assetsDir: settings.cardRendererAssetsDir,
      logger,
      compileLimit: typstCompileLimit,
    }),
    unitCardRenderer: createUnitCardRendererAdapter({
      allowedMediaOrigin: settings.allowedMediaOrigin,
      assetsDir: settings.cardRendererAssetsDir,
      logger,
      compileLimit: typstCompileLimit,
    }),
    assetStorage,
    gameSessionUseCases,
    // Card publishing logs here a rollback that failed, so the operator can
    // delete the unprintable version it left behind.
    logger,
  });

  const wired: AppUseCases = { useCases, gameSessionUseCases };
  return wired;
};

/**
 * Mount CORS, HTTP routes, and WebSocket seats on the process Fastify app.
 *
 * HTTP auth runs in route registration. WebSocket upgrade auth runs when the
 * socket opens. Both share the Auth0 adapter created at startup.
 *
 * @param app - The Fastify instance `createApp` is building.
 * @param clientOrigins - Browser origins CORS allows.
 * @param auth - The one token verifier both transports share.
 * @param appRoutes - The HTTP and socket routes to mount.
 * @param watchSocket - Puts each upgraded socket under the heartbeat.
 */
const mountApp = async (
  app: FastifyApp,
  clientOrigins: readonly string[],
  auth: AuthPort,
  appRoutes: AppRoutes,
  watchSocket: SocketHeartbeat['watch'],
): Promise<void> => {
  // Registered before the routes so browser preflight is answered for them.
  await app.register(cors, createCorsOptions(clientOrigins));
  // Registered before the routes so every route, and every socket upgrade,
  // counts against the caller's allowance.
  await app.register(rateLimit, createRateLimitOptions());

  // Each HTTP route checks the token its own contract requires.
  registerHttp(app, auth, appRoutes.routes);
  // Socket routes check the token during the upgrade, before any game code runs.
  await registerWs(app, auth, appRoutes.wsRoutes, watchSocket);
};

/**
 * Build the server from its environment: every adapter once, the use cases
 * over them, and the routes mounted on a new Fastify instance.
 *
 * Nothing is built when this module is imported, so a spec or a script can
 * import composition without opening a database pool or reading the
 * environment. `main.ts` calls this once and listens on the result.
 *
 * @param env - The environment to configure from, `process.env` in production.
 * @returns The configured Fastify app, not yet listening.
 */
const createApp = async (env: AppEnv): Promise<FastifyApp> => {
  // TODO(wrong): the instance is no longer built at import, and configureApp
  // is now mountApp, called below; each createApp call builds its own.
  /** Process-wide Fastify instance; configured by {@link configureApp}. */
  // Read first, so a bad TRUST_PROXY stops startup by name before any adapter.
  const app = FastifyInstance({
    logger: createLoggerOptions(),
    // Behind the platform's load balancer the rate limit must key on the
    // forwarded client address, not the balancer's.
    trustProxy: readTrustProxy(env),
  });

  const logger = toLoggerPort(app);

  // Every setting outside R2 is read, and refused by name, before any adapter
  // exists, so a misconfigured start fails without opening anything.
  const settings = readAppSettings(env);

  const { assetStorage, r2Client } = createR2AssetStorage(env, logger);
  // Closing the app also releases the R2 client's keep-alive sockets, which
  // would otherwise hold the process open after a SIGTERM shutdown.
  app.addHook('onClose', () => {
    r2Client.destroy();
  });

  // Built once; live games read the creator's owned armies from this same
  // storage when a game is created.
  const dbRoot: StoragePort = createDbRoot(logger, settings.connectionString);
  // Closing the app (on shutdown) releases the pool after the last request.
  app.addHook('onClose', async () => {
    await dbRoot.close();
  });

  // One verifier for both transports: HTTP and the WebSocket upgrade refuse the
  // same tokens for the same reasons.
  const auth = createAuthInfrastructure(logger, {
    domain: settings.auth0Domain,
    audience: settings.auth0Audience,
  });

  const { useCases, gameSessionUseCases } = createAppUseCases(
    settings,
    dbRoot,
    assetStorage,
    logger,
  );

  // Live games are held in memory only: once a minute, a game idle for ten
  // minutes with no socket is dropped. Closing the app stops the timer.
  const stopSessionSweep = startIdleSessionSweep({
    intervalMs: SESSION_SWEEP_INTERVAL_MS,
    sweep: gameSessionUseCases.evictIdleSessions,
  });
  app.addHook('onClose', () => {
    stopSessionSweep();
  });

  // A game is kept while a socket is open on it, so a connection lost without
  // a close would hold its game for good: every socket is pinged twice a
  // minute and dropped when it stops answering. Closing the app stops the timer.
  const socketHeartbeat = startSocketHeartbeat({
    intervalMs: SOCKET_HEARTBEAT_INTERVAL_MS,
  });
  app.addHook('onClose', () => {
    socketHeartbeat.stop();
  });

  // TODO(wrong): there is no configureApp now; mountApp mounts these routes
  // just below, still inside createApp.
  // The interface layer binds contracts to use cases; nothing is mounted on
  // Fastify until configureApp.
  const appRoutes: AppRoutes = {
    routes: createRoutes(useCases, logger),
    wsRoutes: createWsRoutes(gameSessionUseCases, logger),
  };

  await mountApp(
    app,
    settings.clientOrigins,
    auth,
    appRoutes,
    socketHeartbeat.watch,
  );
  return app;
};

export { createApp };
export type { AppEnv };
