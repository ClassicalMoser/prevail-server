import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import Fastify from 'fastify';
import type { AuthPort, RegisteredWsRoute } from '@ports';
import { WebSocket } from 'ws';
import { registerWs } from './register-ws';

const allowAllAuth: AuthPort = {
  checkToken: async () => ({ subject: 'test-subject' }),
};

// An auth port that refuses every token.
const denyAuth: AuthPort = {
  checkToken: async () => ({
    message: 'Unauthorized',
    status: 401,
    success: false,
  }),
};

// A real socket needs a real port: listen on port 0 and return the port the OS
// chose.
const listen = async (
  app: ReturnType<typeof Fastify>,
): Promise<{ port: number; close: () => Promise<void> }> => {
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Expected TCP address');
  }
  return {
    close: async () => {
      await app.close();
    },
    port: address.port,
  };
};

describe('websocket route registration', () => {
  it('rejects upgrade when auth fails', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // A socket route that needs the game:play permission.
    const route: RegisteredWsRoute = {
      auth: {
        authRequired: true,
        permissionsRequired: ['game:play'],
      },
      onConnection: async () => {
        /* No-op */
      },
      path: '/ws/test',
    };

    const app = Fastify();
    await registerWs(app, denyAuth, [route], vi.fn<() => void>());
    const server = await listen(app);

    const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws/test`, {
      // The client presents a token the auth port will refuse.
      headers: { authorization: 'Bearer bad' },
    });
    const [code] = (await once(ws, 'close')) as [number]; // 'once' types the event args as unknown[]

    // A refused upgrade is closed with 1008, the policy-violation code.
    expect(code).toBe(1008);
    await server.close();
  });

  it(
    'accepts authenticated upgrade and delivers a message',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const route: RegisteredWsRoute = {
        auth: {
          authRequired: true,
          permissionsRequired: ['game:play'],
        },
        // Once admitted, the route sends one snapshot-shaped message.
        onConnection: async (_wire, socket) => {
          socket.send(
            JSON.stringify({
              payload: { ok: true },
              type: 'gameSnapshot',
            }),
          );
        },
        path: '/ws/test',
      };

      const app = Fastify();
      await registerWs(app, allowAllAuth, [route], vi.fn<() => void>());
      const server = await listen(app);

      const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws/test`, {
        // A header token that the auth port accepts.
        headers: { authorization: 'Bearer good' },
      });
      const [data] = (await once(ws, 'message')) as [Buffer | string]; // 'once' types the event args as unknown[]
      ws.close();

      // The client receives the message the route sent.
      expect(JSON.parse(String(data))).toStrictEqual({
        payload: { ok: true },
        type: 'gameSnapshot',
      });
      await server.close();
    },
  );

  it(
    'accepts access_token query on upgrade (browser WebSocket auth)',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const route: RegisteredWsRoute = {
        auth: {
          authRequired: true,
          permissionsRequired: ['game:play'],
        },
        onConnection: async (_wire, socket) => {
          socket.send(
            JSON.stringify({
              payload: { ok: true },
              type: 'gameSnapshot',
            }),
          );
        },
        path: '/ws/test-query',
      };

      const app = Fastify();
      await registerWs(app, allowAllAuth, [route], vi.fn<() => void>());
      const server = await listen(app);

      const ws = new WebSocket(
        // A browser cannot set Authorization on a socket, so the token rides in
        // the query.
        `ws://127.0.0.1:${server.port}/ws/test-query?access_token=good`,
      );
      const [data] = (await once(ws, 'message')) as [Buffer | string]; // 'once' types the event args as unknown[]
      ws.close();

      expect(JSON.parse(String(data))).toStrictEqual({
        payload: { ok: true },
        type: 'gameSnapshot',
      });
      await server.close();
    },
  );

  it(
    'closes with 1009 a client whose frame is larger than 64 KiB',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A route that would hand every frame to the game once admitted.
      const route: RegisteredWsRoute = {
        auth: { authRequired: true, permissionsRequired: [] },
        onConnection: async (_wire, socket) => {
          socket.onMessage(() => {
            /* The frame's content does not matter to this case. */
          });
        },
        path: '/ws/test-size',
      };
      const app = Fastify();
      await registerWs(app, allowAllAuth, [route], vi.fn<() => void>());
      await app.ready();
      const client = await app.injectWS('/ws/test-size', {
        headers: { authorization: 'Bearer good' },
      });
      const closeCodes: number[] = [];
      client.on('close', (code: number) => closeCodes.push(code));

      // One byte over 64 KiB: far larger than any choice or step a client sends.
      client.send('x'.repeat(64 * 1024 + 1));
      await delay(200);
      client.terminate();
      await app.close();

      // 1009 is the WebSocket code for a message too big to accept.
      expect(closeCodes).toStrictEqual([1009]);
    },
  );
});
