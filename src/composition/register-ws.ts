import type { FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import type { AuthPort, WsRouteRegistry } from '@ports';
import type { HeartbeatSocket } from './heartbeat-socket';
import { mountWsRoute } from './mount-ws-route';

/**
 * The largest socket frame, in bytes, the server reads.
 *
 * The largest message a client sends is a seat's player choice or a watcher's
 * step, a few hundred bytes of JSON; 64 KiB is far above that. Without a limit
 * `ws` accepts frames up to 100 MiB and the route would `JSON.parse` each one,
 * so a single client could hold the server's memory and event loop. A larger
 * frame closes the socket with 1009 (message too big).
 */
const maxSocketFrameBytes = 64 * 1024;

/**
 * Register the WebSocket plugin and one Fastify route per socket route.
 *
 * Upgrade auth uses the Authorization header when a client can set it, and
 * `access_token` in the query when it cannot. A failed check closes the
 * socket with 1008 before seat handlers run.
 *
 * @param app - Fastify instance.
 * @param authPort - Token check used during upgrade.
 * @param routes - Socket routes from the contract registry.
 * @param watchSocket - Puts each upgraded socket under the heartbeat.
 */
const registerWs = async (
  app: FastifyInstance,
  authPort: AuthPort,
  routes: WsRouteRegistry,
  watchSocket: (socket: HeartbeatSocket) => void,
): Promise<void> => {
  // Must come before any route declares { websocket: true }.
  await app.register(websocket, {
    options: { maxPayload: maxSocketFrameBytes },
  });

  for (const route of routes) {
    mountWsRoute(app, authPort, route, watchSocket);
  }
};

export { registerWs };
