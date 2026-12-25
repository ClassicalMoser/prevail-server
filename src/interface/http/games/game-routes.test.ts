import assert from 'node:assert/strict';
import type { GameSessionUseCasesPort, WireRouteRequest } from '@ports';
import { createGameRoutes } from './game-routes';
import { recordingLogger } from '@testing';

const logger = recordingLogger();

// A partial use-case double: only createVsBotGame exists, and it echoes the
// subject and mode.
const useCases = (): GameSessionUseCasesPort =>
  ({
    createVsBotGame: async (subject, body) => ({
      data: `${subject}:${body.gameMode}`,
      success: true,
    }),
  }) as GameSessionUseCasesPort; // partial double; this suite only hits createVsBotGame

// A request to start a mini game against a bot, the human playing white, with
// two army ids.
const createBody = {
  blackArmyId: '550e8400-e29b-41d4-a716-446655440002',
  gameMode: 'mini' as const,
  humanSide: 'white' as const,
  whiteArmyId: '550e8400-e29b-41d4-a716-446655440001',
};

describe('createGameRoutes function', () => {
  it('rejects create when auth is missing', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const [route] = createGameRoutes(useCases(), logger);
    assert.ok(route !== undefined);

    // A request with no auth field, as when no token was sent.
    const result = await route.invoke({
      body: createBody,
      headers: {},
      params: {},
      query: {},
    } satisfies WireRouteRequest);

    // The route answers 401 and the game is not created.
    expect(result).toStrictEqual({
      message: 'Unauthorized',
      status: 401,
      success: false,
    });
  });

  it(
    'creates a vs-bot game for the authenticated subject',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const [route] = createGameRoutes(useCases(), logger);
      assert.ok(route !== undefined);

      const result = await route.invoke({
        // The caller is authenticated as auth0|human.
        auth: { subject: 'auth0|human' },
        body: createBody,
        headers: {},
        params: {},
        query: {},
      } satisfies WireRouteRequest);

      // The id the echo returns shows the use case got the authenticated
      // subject and the body's mode.
      expect(result).toStrictEqual({
        data: 'auth0|human:mini',
        success: true,
      });
    },
  );

  it(
    "answers a replay with the use case's refusal for the subject and game",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A double that refuses, echoing what it was asked for.
      const asked: [string, string][] = [];
      const replayUseCases = {
        getGameReplay: async (subject: string, gameId: string) => {
          asked.push([subject, gameId]);
          return {
            message: 'The game is not over',
            status: 409,
            success: false as const,
          };
        },
      } as unknown as GameSessionUseCasesPort; // partial double; this case only hits getGameReplay
      const route = createGameRoutes(replayUseCases, logger).find(
        (registered) => registered.path === '/games/id/:gameId/replay',
      );
      assert.ok(route !== undefined);

      const result = await route.invoke({
        auth: { subject: 'auth0|human' },
        body: undefined,
        headers: {},
        params: { gameId: '550e8400-e29b-41d4-a716-446655440003' },
        query: {},
      } satisfies WireRouteRequest);

      // The authenticated subject and the path's game id reach the use case,
      // and its 409 is the answer.
      expect(asked).toStrictEqual([
        ['auth0|human', '550e8400-e29b-41d4-a716-446655440003'],
      ]);
      expect(result).toStrictEqual({
        message: 'The game is not over',
        status: 409,
        success: false,
      });
    },
  );

  it(
    'opens a room for the authenticated subject with the body it sent',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A double that seats the creator on black and echoes who asked, and
      // in which mode, as the room's id.
      const roomUseCases = {
        createRoom: async (subject: string, body: { gameMode: string }) => ({
          data: {
            gameId: `${subject}:${body.gameMode}`,
            side: 'black' as const,
          },
          success: true as const,
        }),
      } as unknown as GameSessionUseCasesPort; // partial double; this case only hits createRoom
      const route = createGameRoutes(roomUseCases, logger).find(
        (registered) => registered.path === '/rooms',
      );
      assert.ok(route !== undefined);

      const result = await route.invoke({
        auth: { subject: 'auth0|creator' },
        body: {
          armyId: '550e8400-e29b-41d4-a716-446655440001',
          gameMode: 'mini',
        },
        headers: {},
        params: {},
        query: {},
      } satisfies WireRouteRequest);

      expect(result).toStrictEqual({
        data: { gameId: 'auth0|creator:mini', side: 'black' },
        success: true,
      });
    },
  );

  it(
    'lists the open rooms for the authenticated subject',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A double that records who asked and answers one room.
      const asked: string[] = [];
      const room = {
        gameMode: 'mini' as const,
        id: '550e8400-e29b-41d4-a716-446655440004',
      };
      const roomUseCases = {
        getOpenRooms: async (subject: string) => {
          asked.push(subject);
          return { data: [room], success: true as const };
        },
      } as unknown as GameSessionUseCasesPort; // partial double; this case only hits getOpenRooms
      const route = createGameRoutes(roomUseCases, logger).find(
        (registered) => registered.path === '/rooms/open',
      );
      assert.ok(route !== undefined);

      const result = await route.invoke({
        auth: { subject: 'auth0|visitor' },
        body: undefined,
        headers: {},
        params: {},
        query: {},
      } satisfies WireRouteRequest);

      // The list is the visitor's: the use case leaves their own room out.
      expect(asked).toStrictEqual(['auth0|visitor']);
      expect(result).toStrictEqual({ data: [room], success: true });
    },
  );

  it(
    "joins the path's room for the authenticated subject with their army",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A double that records what it was asked and seats the joiner on black.
      const asked: unknown[] = [];
      const roomUseCases = {
        joinRoom: async (subject: string, roomId: string, body: unknown) => {
          asked.push([subject, roomId, body]);
          return {
            data: { gameId: roomId, side: 'black' as const },
            success: true as const,
          };
        },
      } as unknown as GameSessionUseCasesPort; // partial double; this case only hits joinRoom
      const route = createGameRoutes(roomUseCases, logger).find(
        (registered) => registered.path === '/rooms/id/:roomId/join',
      );
      assert.ok(route !== undefined);

      const result = await route.invoke({
        auth: { subject: 'auth0|joiner' },
        body: { armyId: '550e8400-e29b-41d4-a716-446655440002' },
        headers: {},
        params: { roomId: '550e8400-e29b-41d4-a716-446655440004' },
        query: {},
      } satisfies WireRouteRequest);

      expect(asked).toStrictEqual([
        [
          'auth0|joiner',
          '550e8400-e29b-41d4-a716-446655440004',
          { armyId: '550e8400-e29b-41d4-a716-446655440002' },
        ],
      ]);
      expect(result).toStrictEqual({
        data: {
          gameId: '550e8400-e29b-41d4-a716-446655440004',
          side: 'black',
        },
        success: true,
      });
    },
  );
});
