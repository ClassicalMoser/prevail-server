import FastifyInstance from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { createRoutes, createWsRoutes } from '@interface';
import type { LoggerPort, StoragePort, UseCasesPort } from '@ports';
import process from 'node:process';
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
import { registerHttp } from './register-http';
import { registerWs } from './register-ws';
import { createCorsOptions } from './cors-options';
import { createFanoutEnginePorts } from './create-fanout-engine-ports';
import { createLoggerOptions } from './logger-options';
import { createRateLimitOptions } from './rate-limit-options';
import { readAllowedMediaOrigin } from './read-allowed-media-origin';
import { readClientOrigins } from './read-client-origins';
import { requireEnv } from './require-env';
import { resolveCardRendererAssetsDir } from './resolve-card-renderer-assets-dir';
import { SESSION_SWEEP_INTERVAL_MS } from './session-sweep-interval';
import { startIdleSessionSweep } from './start-idle-session-sweep';

/** Process-wide Fastify instance; configured by {@link configureApp}. */
const app = FastifyInstance({ logger: createLoggerOptions() });

// Inner layers log through this port, so every layer shares Fastify's one
// log stream and format.
const logger: LoggerPort = {
  info: (message: string): void => app.log.info(message),
  warn: (message: string): void => app.log.warn(message),
  error: (message: string): void => app.log.error(message),
};

// Startup fails here, naming the variable, if anything the server needs is unset.
const connectionString = requireEnv(process.env, 'DB_CONNECTION_STRING');
const auth0Domain = requireEnv(process.env, 'AUTH0_DOMAIN');
const auth0Audience = requireEnv(process.env, 'AUTH0_AUDIENCE');
const clientOrigins = readClientOrigins(
  process.env.CLIENT_ORIGINS,
  process.env.NODE_ENV,
);
const allowedMediaOrigin = readAllowedMediaOrigin(process.env);
const cardRendererAssetsDir = resolveCardRendererAssetsDir(
  process.env.CARD_RENDERER_ASSETS_DIR,
  process.cwd(),
);

// Card images and print files live in Cloudflare R2, which speaks the S3 API.
const r2Client = createR2Client({
  endpoint: requireEnv(process.env, 'R2_S3_ENDPOINT'),
  accessKeyId: requireEnv(process.env, 'R2_ACCESS_KEY_ID'),
  secretAccessKey: requireEnv(process.env, 'R2_SECRET_ACCESS_KEY'),
});

const assetStorage = createAssetStorage({
  bucket: requireEnv(process.env, 'R2_BUCKET'),
  client: r2Client,
  logger,
});

// Built once; live games read the creator's owned armies from this same
// storage when a game is created.
const dbRoot: StoragePort = createDbRoot(logger, connectionString);
// Closing the app (on shutdown) releases the pool after the last request.
app.addHook('onClose', async () => {
  await dbRoot.close();
});

// One verifier for both transports: HTTP and the WebSocket upgrade refuse the
// same tokens for the same reasons.
const auth = createAuthInfrastructure(logger, {
  domain: auth0Domain,
  audience: auth0Audience,
});

// Live games write through engine ports that fan each write out to sockets.
// The session does not exist until its use cases are built, so the session is
// bound to the ports after. A round snapshot that fails to send is logged
// through the same logger as every other layer.
const { enginePorts, bindSession } = createFanoutEnginePorts(logger);

const gameSessionUseCases = createGameSessionUseCases({
  enginePorts,
  // An evicted session's game, streams and snapshots leave the engine too.
  forgetEngineGame: enginePorts.forgetGame,
  logger,
  ownedArmyStorage: dbRoot.ownedArmyStorage,
});
bindSession(gameSessionUseCases);

// Live games are held in memory only: once a minute, a game idle for ten
// minutes with no socket is dropped. Closing the app stops the timer.
const stopSessionSweep = startIdleSessionSweep({
  intervalMs: SESSION_SWEEP_INTERVAL_MS,
  sweep: gameSessionUseCases.evictIdleSessions,
});
app.addHook('onClose', async () => {
  stopSessionSweep();
});

// Each Typst compile is its own process holding a whole card in memory. Two at
// once keeps a small host responsive while authors preview and a publish
// renders every asset of a card; further renders wait their turn.
const MAX_CONCURRENT_TYPST_COMPILES = 2;

// One limit for both renderers, so unit and command cards share the cap
// rather than each getting their own.
const typstCompileLimit = createConcurrencyLimit(MAX_CONCURRENT_TYPST_COMPILES);

const useCases: UseCasesPort = createUseCasesRoot({
  storagePort: dbRoot,
  commandCardRenderer: createCommandCardRendererAdapter({
    assetsDir: cardRendererAssetsDir,
    logger,
    compileLimit: typstCompileLimit,
  }),
  unitCardRenderer: createUnitCardRendererAdapter({
    allowedMediaOrigin,
    assetsDir: cardRendererAssetsDir,
    logger,
    compileLimit: typstCompileLimit,
  }),
  assetStorage,
  gameSessionUseCases,
});

// The interface layer binds contracts to use cases; nothing is mounted on
// Fastify until configureApp.
const routes = createRoutes(useCases, logger);
const wsRoutes = createWsRoutes(gameSessionUseCases, logger);

/**
 * Mount CORS, HTTP routes, and WebSocket seats on the process Fastify app.
 *
 * HTTP auth runs in route registration. WebSocket upgrade auth runs when the
 * socket opens. Both share the Auth0 adapter created at startup.
 */
const configureApp = async (): Promise<void> => {
  // Registered before the routes so browser preflight is answered for them.
  await app.register(cors, createCorsOptions(clientOrigins));
  // Registered before the routes so every route, and every socket upgrade,
  // counts against the caller's allowance.
  await app.register(rateLimit, createRateLimitOptions());

  // Each HTTP route checks the token its own contract requires.
  registerHttp(app, auth, routes);
  // Socket routes check the token during the upgrade, before any game code runs.
  await registerWs(app, auth, wsRoutes);
};

export { app, configureApp };
