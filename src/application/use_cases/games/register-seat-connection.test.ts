import {
  blackInGameWsContract,
  whiteInGameWsContract,
} from '@classicalmoser/prevail-contracts';
import {
  gameSchema,
  getLegalPlayerChoiceOptions,
  PLAYER_CHOICE_EVENT_TYPE,
  projectGameForVisibility,
} from '@classicalmoser/prevail-rules/domain';
import type { GameSessionOutbound } from '@ports';
import assert from 'node:assert/strict';
import {
  blackArmyId,
  hostedRoom,
  miniArmy,
  liveGameStore,
  seatConnection,
  whiteArmyId,
} from '@testing';
import { createVsBotGame } from './create-vs-bot-game';
import { submitPlayerChoice } from './submit-player-choice';
import { registerSeatConnection } from './register-seat-connection';

describe('registerSeatConnection function', () => {
  it(
    'rejects seat registration for the wrong subject',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Mini-legal armies for both sides, so a vs-bot game can be created.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });

      const created = await createVsBotGame(store, 'human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      expect(created).toMatchObject({
        success: true,
        data: expect.any(String),
      });
      assert.ok(created.success);

      // A different subject tries to sit in the human's seat.
      const registered = await registerSeatConnection(store, {
        close: vi.fn<(reason: string) => void>(),
        gameId: created.data,
        send: () => {
          /* Unused */
        },
        side: 'white',
        subject: 'other-sub',
      });

      expect(registered).toMatchObject({
        message: expect.any(String),
        status: 403,
        success: false,
      });
    },
  );

  it(
    'sends a seat-visible gameSnapshot when a seat connects',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Mini-legal armies for both sides, so a vs-bot game can be created.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });

      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      expect(created).toMatchObject({
        success: true,
        data: expect.any(String),
      });
      assert.ok(created.success);

      // Record what the human's socket receives on connecting.
      const messages: GameSessionOutbound[] = [];
      const registered = await registerSeatConnection(store, {
        close: vi.fn<(reason: string) => void>(),
        gameId: created.data,
        send: (message) => {
          messages.push(message);
        },
        side: 'white',
        subject: 'auth0|human-sub',
      });

      expect(registered.success).toBe(true);
      // TODO(wrong): the one message is now the seat's game record (opening
      // state, events and current state, in its view), not a snapshot.
      // Connecting sends exactly one message, the seat's own snapshot, before anything else.
      expect(messages).toStrictEqual([
        expect.objectContaining({ type: 'gameRecord' }),
      ]);

      // Client parses the JSON wire form with the seat contract schema; the
      // record's current state is the seat's view of the game.
      const parsed = whiteInGameWsContract.validators.outbound.gameRecord.parse(
        structuredClone(messages[0]?.payload),
      ).gameState;
      expect(parsed).toMatchObject({
        cardState: { visibility: 'whiteSeen' },
        visibility: 'whiteSeen',
      });
      expect([
        parsed.reservedUnits.length,
        parsed.cardState.white.inHand.length,
        parsed.cardState.black.inHand.length,
      ]).toStrictEqual([8, 8, 8]);
    },
  );

  it(
    "opens with the game record in the seat's own view",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The human plays black, so the bot (white) sets up first and the game
      // already has events when the human's socket connects.
      const { store, enginePorts } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'black',
        whiteArmyId,
      });
      assert.ok(created.success);

      const messages: GameSessionOutbound[] = [];
      await registerSeatConnection(store, {
        close: vi.fn<(reason: string) => void>(),
        gameId: created.data,
        send: (message) => {
          messages.push(message);
        },
        side: 'black',
        subject: 'auth0|human-sub',
      });

      // The stored game is what the record must show, as black may see it:
      // with the bot's setup in its events, so a reload keeps the log.
      const game = await enginePorts.gameStorage.getGame(created.data, 'mini');
      assert.ok(game?.result === true);
      const stored = gameSchema.parse(game.data);
      expect(stored.events.length).toBeGreaterThan(0);
      // The client parses it with the black seat contract's schema.
      expect(messages.map((message) => message.type)).toStrictEqual([
        'gameRecord',
      ]);
      expect(
        blackInGameWsContract.validators.outbound.gameRecord.parse(
          structuredClone(messages[0]?.payload),
        ),
      ).toStrictEqual(projectGameForVisibility(stored, 'blackSeen'));
    },
  );

  it(
    'serializes reconnect bot resume with in-flight submits and opens with gameRecord',
    { timeout: 15_000 },
    async () => {
      expect.hasAssertions();

      // A 25 ms bot gap makes the bot's reply slow enough to overlap with the reconnect below.
      const { store, enginePorts } = liveGameStore(
        {
          [blackArmyId]: miniArmy(blackArmyId),
          [whiteArmyId]: miniArmy(whiteArmyId),
        },
        { botTurnGapMs: 25 },
      );

      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      assert.ok(created.success);

      // Read the stored opening so the setup placement below is built from the rules' own offer.
      const game = await enginePorts.gameStorage.getGame(created.data, 'mini');
      assert.ok(game !== undefined);
      assert.ok(game.result);
      const options = getLegalPlayerChoiceOptions(
        gameSchema.parse(game.data).gameState,
      );
      assert.ok(options !== null);
      assert.ok(options.choiceType === 'setupUnits');

      const { setupUnits } = options;
      const unitPlacements = setupUnits.units.map((unit, index) => {
        const coordinate = setupUnits.coordinates[index];
        assert.ok(coordinate !== undefined);
        const placement = {
          placement: {
            coordinate,
            facing: 'south' as const,
          },
          unit,
        };
        return placement;
      });
      const firstPlacement = unitPlacements[0];
      assert.ok(firstPlacement !== undefined);

      const messages: GameSessionOutbound[] = [];
      // The human's setup submit is started but not awaited, so it is still in flight when the socket connects.
      const submitPromise = submitPlayerChoice(store, {
        gameId: created.data,
        playerChoice: {
          choiceType: 'setupUnits',
          commanderCoordinate: firstPlacement.placement.coordinate,
          eventType: PLAYER_CHOICE_EVENT_TYPE,
          player: 'white',
          unitPlacements,
        },
        side: 'white',
        subject: 'auth0|human-sub',
      });

      // The same seat connects while that submit (and the bot reply it triggers) is running.
      const registerPromise = registerSeatConnection(store, {
        close: vi.fn<(reason: string) => void>(),
        gameId: created.data,
        send: (message) => {
          messages.push(message);
        },
        side: 'white',
        subject: 'auth0|human-sub',
      });

      // Both finish; the connection is queued with the submit, so neither is lost.
      const [submitted, registered] = await Promise.all([
        submitPromise,
        registerPromise,
      ]);

      expect(submitted).toStrictEqual({ data: undefined, success: true });
      expect(registered).toStrictEqual({ data: undefined, success: true });
      expect(messages[0]).toMatchObject({ type: 'gameRecord' });
    },
  );

  it(
    'refuses a fifth socket on one seat with 429',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A vs-bot game whose human seat already has four sockets open.
      const { store } = liveGameStore({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });
      const created = await createVsBotGame(store, 'auth0|human-sub', {
        blackArmyId,
        gameMode: 'mini',
        humanSide: 'white',
        whiteArmyId,
      });
      assert.ok(created.success);
      const seat = {
        gameId: created.data,
        side: 'white' as const,
        subject: 'auth0|human-sub',
      };
      const open = Array.from(
        { length: 4 },
        () => seatConnection(seat).connection,
      );
      store.connections.set(created.data, new Set(open));

      // The owner opens a fifth socket on the same seat.
      const fifth = seatConnection(seat);
      const registered = await registerSeatConnection(store, fifth.connection);

      // Refused before it joins the fan-out, and sent nothing.
      expect(registered).toStrictEqual({
        message: 'Too many sockets already open',
        status: 429,
        success: false,
      });
      expect(fifth.sent).toStrictEqual([]);
    },
  );

  it(
    "admits a room's creator to wait, sending nothing until the room is joined",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The fixture opens a room and registers its creator's socket.
      const { store, roomId, creatorSeat } = await hostedRoom();

      // The socket is in the room's fan-out set, and has been sent nothing:
      // there is no game to show yet.
      expect(store.connections.get(roomId)?.has(creatorSeat.connection)).toBe(
        true,
      );
      expect(creatorSeat.sent).toStrictEqual([]);
    },
  );

  it(
    'refuses anyone but the creator a seat in a room',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, roomId } = await hostedRoom();
      const stranger = seatConnection({
        gameId: roomId,
        side: 'black',
        subject: 'auth0|stranger',
      });

      const result = await registerSeatConnection(store, stranger.connection);

      // The free seat is nobody's until a player joins through `joinRoom`.
      expect(result).toStrictEqual({
        message: 'Seat not assigned to this player',
        status: 403,
        success: false,
      });
    },
  );
});
