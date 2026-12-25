import { gameIdParamsSchema, recordSchema, recordingLogger } from '@testing';
import { setTimeout as delay } from 'node:timers/promises';
import { createInboundHandler } from './create-inbound-handler';
import { implementWsRoute } from './implement-ws-route';
import type { WsSocket } from './ws-types';

/** A socket whose handlers the test can fire. */
// A socket stand-in: the test fires its message and close events and reads what
// was sent and closed.
const fakeSocket = (): {
  socket: WsSocket;
  sent: string[];
  closed: unknown[];
  fireMessage: (raw: string) => void;
  fireClose: () => void;
} => {
  const sent: string[] = [];
  const closed: unknown[] = [];
  const handlers: { message: (raw: string) => void; close: () => void } = {
    close: () => {
      /* Unused until the route registers it. */
    },
    message: () => {
      /* Unused until the route registers it. */
    },
  };
  const socket: WsSocket = {
    close: (code, reason) => closed.push([code, reason]),
    onClose: (handler) => {
      handlers.close = handler;
    },
    onMessage: (handler) => {
      handlers.message = handler;
    },
    send: (data) => sent.push(data),
  };
  return {
    closed,
    fireClose: () => handlers.close(),
    fireMessage: (raw) => handlers.message(raw),
    sent,
    socket,
  };
};

// An authenticated connection for game g.
const wire = {
  auth: { subject: 'auth0|a' },
  headers: {},
  params: { gameId: 'g' },
};

// Builds a route with one inbound type, step, and handlers a case can override.
const buildRoute = (overrides: {
  open?: () => Promise<
    { ok: true; connectionHandle: string } | { ok: false; reason: string }
  >;
  close?: () => void;
}): ReturnType<typeof implementWsRoute> =>
  implementWsRoute({
    auth: { authRequired: true, permissionsRequired: [] },
    buildContext: (admitted) => admitted.params.gameId,
    close: overrides.close ?? ((): void => undefined),
    inbound: new Map([
      [
        'step',
        createInboundHandler({
          emptyPayloadAllowed: true,
          run: async () => ({ ok: true as const }),
          schema: recordSchema,
        }),
      ],
    ]),
    logger: recordingLogger(),
    open:
      overrides.open ??
      (async () => ({ connectionHandle: 'h', ok: true as const })),
    paramsSchema: gameIdParamsSchema,
    path: '/ws/games/id/:gameId/bot-vs-bot',
    rejectedType: 'stepRejected',
  });

describe('implementWsRoute function', () => {
  it(
    "closes with the open handler's reason when it refuses",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { socket, closed } = fakeSocket();
      const route = buildRoute({
        // The open handler refuses the connection.
        open: async () => ({ ok: false, reason: 'Forbidden' }),
      });
      await route.onConnection(wire, socket);

      // The client is closed with 1008 and the open handler's own reason.
      expect(closed).toStrictEqual([[1008, 'Forbidden']]);
    },
  );

  it(
    'answers a bad frame with the route rejection',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { socket, sent, fireMessage } = fakeSocket();
      await buildRoute({}).onConnection(wire, socket);
      // The client sends text that is not JSON.
      fireMessage('nope');
      await delay(10);

      // It is answered with the route's rejection type, stepRejected.
      expect(JSON.parse(String(sent[0]))).toStrictEqual({
        payload: { errorReason: 'Invalid JSON', result: false },
        type: 'stepRejected',
      });
    },
  );

  it('tells the game when the socket closes', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const closedFor: unknown[] = [];
    const { socket, fireClose } = fakeSocket();
    // The close handler is how the game learns a player has left.
    const route = buildRoute({ close: () => closedFor.push('left') });
    await route.onConnection(wire, socket);
    fireClose();

    // The close handler ran when the socket closed.
    expect(closedFor).toStrictEqual(['left']);
  });

  it(
    'tells the game when the socket closed while it was being registered',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const closedFor: unknown[] = [];
      const { socket, fireClose } = fakeSocket();
      // The client leaves while the game is still registering it (the queue can
      // be busy with bot turns for seconds).
      const route = buildRoute({
        close: () => closedFor.push('left'),
        open: async () => {
          fireClose();
          return { connectionHandle: 'h', ok: true };
        },
      });
      await route.onConnection(wire, socket);

      // Once registration finished, the game was told the socket is gone.
      expect(closedFor).toStrictEqual(['left']);
    },
  );

  it(
    'closes the socket normally, with the reason, when the game closes it',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { socket, closed } = fakeSocket();
      // The open handler keeps the close it is handed, as a seat's connection
      // does, and the game uses it later.
      const kept: { close: (reason: string) => void } = {
        close: vi.fn<(reason: string) => void>(),
      };
      const route = implementWsRoute({
        auth: { authRequired: true, permissionsRequired: [] },
        buildContext: (admitted) => admitted.params.gameId,
        close: vi.fn<() => void>(),
        inbound: new Map(),
        logger: recordingLogger(),
        open: async (_context, _sendJson, closeSocket) => {
          kept.close = closeSocket;
          return { connectionHandle: 'h', ok: true as const };
        },
        paramsSchema: gameIdParamsSchema,
        path: '/ws/games/id/:gameId/white',
        rejectedType: 'choiceRejected',
      });
      await route.onConnection(wire, socket);

      kept.close('The game is no longer hosted');

      // 1000 is a normal closure: the client did nothing wrong.
      expect(closed).toStrictEqual([[1000, 'The game is no longer hosted']]);
    },
  );
});
