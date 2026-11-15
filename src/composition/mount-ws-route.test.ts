import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import type { AuthPort, RegisteredWsRoute } from '@ports';
import { setTimeout as delay } from 'node:timers/promises';
import { mountWsRoute } from './mount-ws-route';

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
      mountWsRoute(app, slowAuth, route);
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
});
