import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import type { AuthPort, RegisteredWsRoute } from '@ports';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { mountWsRoute } from './mount-ws-route';
import { startSocketHeartbeat } from './start-socket-heartbeat';

/**
 * Serve one open route under a 40 ms heartbeat on a real port, connect a
 * client to it, and report whether the client is still connected 200 ms on.
 *
 * @param autoPong - Whether the client answers pings, as a live browser does.
 * @returns True when the client was still connected.
 */
const staysConnected = async (autoPong: boolean): Promise<boolean> => {
  const route: RegisteredWsRoute = {
    auth: { authRequired: false },
    onConnection: async () => {
      /* The route does nothing: only the heartbeat acts on the socket. */
    },
    path: '/ws/test',
  };
  const anyAuth: AuthPort = { checkToken: async () => ({ subject: 'a' }) };
  const heartbeat = startSocketHeartbeat({ intervalMs: 40 });
  const app = Fastify();
  await app.register(websocket);
  mountWsRoute(app, anyAuth, route, heartbeat.watch);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Expected TCP address');
  }

  // Five beats pass: enough for a ping to go unanswered and the drop to land.
  const client = new WebSocket(`ws://127.0.0.1:${address.port}/ws/test`, {
    autoPong,
  });
  await delay(200);
  const connected = client.readyState === WebSocket.OPEN;

  client.terminate();
  heartbeat.stop();
  await app.close();
  return connected;
};

describe('mountWsRoute function', () => {
  it(
    'hands the route a frame the client sent while its token was being checked',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The token check takes 50 ms, as a remote key lookup can.
      const slowAuth: AuthPort = {
        checkToken: async () => {
          await delay(50);
          return { subject: 'auth0|a' };
        },
      };
      // The route records every frame it is handed once the client is admitted.
      const received: string[] = [];
      const route: RegisteredWsRoute = {
        auth: { authRequired: true, permissionsRequired: [] },
        onConnection: async (_wire, socket) => {
          socket.onMessage((text) => received.push(text));
        },
        path: '/ws/test',
      };
      const app = Fastify();
      await app.register(websocket);
      mountWsRoute(app, slowAuth, route, vi.fn<() => void>());
      await app.ready();

      // The client sends at once, before the token check has answered.
      const client = await app.injectWS('/ws/test', {
        headers: { authorization: 'Bearer good' },
      });
      client.send('early');
      await delay(150);
      client.terminate();
      await app.close();

      // The frame was kept and handed over after admission, not dropped.
      expect(received).toStrictEqual(['early']);
    },
  );

  it(
    'keeps a client that answers the heartbeat connected',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const connected = await staysConnected(true);

      // A player at the board is not cut off for being quiet.
      expect(connected).toBe(true);
    },
  );

  it(
    'drops a client that stops answering the heartbeat',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A client that never pongs stands in for a connection lost without a
      // close.
      const connected = await staysConnected(false);

      expect(connected).toBe(false);
    },
  );
});
