import {
  gameSchema,
  getLegalPlayerChoiceOptions,
  PLAYER_CHOICE_EVENT_TYPE,
} from '@classicalmoser/prevail-rules/domain';
import type { PlayerChoiceEvent } from '@classicalmoser/prevail-rules/domain';
import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import assert from 'node:assert/strict';
import {
  army,
  blackArmyId,
  hostedRoom,
  miniArmy,
  ownedArmyStorage,
  roomCreator,
  roomJoiner,
  startedRoomGame,
  whiteArmyId,
} from '@testing';
import { getSeatSubject } from './get-seat-subject';
import { joinRoom } from './join-room';
import { submitPlayerChoice } from './submit-player-choice';
import { unregisterSeatConnection } from './unregister-seat-connection';

/**
 * White's opening setup for a new mini game: every unit the rules offer, on
 * the coordinates they offer, facing south.
 *
 * @param enginePorts - The engine ports holding the game.
 * @param gameId - The game to read.
 * @returns The setup choice white may legally submit.
 */
const whiteSetup = async (
  enginePorts: EnginePorts,
  gameId: string,
): Promise<PlayerChoiceEvent> => {
  const game = await enginePorts.gameStorage.getGame(gameId, 'mini');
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
      placement: { coordinate, facing: 'south' as const },
      unit,
    };
    return placement;
  });
  const first = unitPlacements[0];
  assert.ok(first !== undefined);
  const setup: PlayerChoiceEvent = {
    choiceType: 'setupUnits',
    commanderCoordinate: first.placement.coordinate,
    eventType: PLAYER_CHOICE_EVENT_TYPE,
    player: 'white',
    unitPlacements,
  };
  return setup;
};

describe('joinRoom function', () => {
  it(
    'answers the joiner with the game, under the room id, and the free side',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator opened the room on white and is connected.
      const { store, roomId } = await hostedRoom();

      const joined = await joinRoom(store, roomJoiner, roomId, {
        armyId: blackArmyId,
      });

      expect(joined).toStrictEqual({
        data: { gameId: roomId, side: 'black' },
        success: true,
      });
    },
  );

  it('gives each player their own seat', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    const { store, roomId } = await hostedRoom();

    await joinRoom(store, roomJoiner, roomId, { armyId: blackArmyId });

    expect(getSeatSubject(store, roomId, 'white')).toBe('auth0|creator');
    expect(getSeatSubject(store, roomId, 'black')).toBe('auth0|joiner');
  });

  it(
    "sends the waiting creator the game record, in white's view, as its first message",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Nothing has been sent to the creator while the room waited.
      const { store, roomId, creatorSeat } = await hostedRoom();
      expect(creatorSeat.sent).toStrictEqual([]);

      await joinRoom(store, roomJoiner, roomId, { armyId: blackArmyId });

      // One message: the whole game. The opponent's hand reads as hidden.
      expect(creatorSeat.sent).toHaveLength(1);
      expect(creatorSeat.sent[0]).toMatchObject({
        payload: { id: roomId },
        type: 'gameRecord',
      });
      expect(JSON.stringify(creatorSeat.sent[0])).not.toContain('"blackArmy"');
    },
  );

  it(
    "sends one player's choice to the other player's seat",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Both players are connected to a game that has just begun; each has
      // been sent its record and nothing else.
      const { store, enginePorts, gameId, creatorSeat, joinerSeat } =
        await startedRoomGame();
      const before = joinerSeat.sent.length;
      const setup = await whiteSetup(enginePorts, gameId);

      // White, the creator, sets up their units.
      const submitted = await submitPlayerChoice(store, {
        gameId,
        playerChoice: setup,
        side: 'white',
        subject: roomCreator,
      });

      // Black's seat hears of it, with no bot answering in between.
      expect(submitted).toStrictEqual({ data: undefined, success: true });
      expect(joinerSeat.sent[before]).toMatchObject({
        payload: { choiceType: 'setupUnits', player: 'white' },
        type: 'playerChoice',
      });
      expect(creatorSeat.sent.at(-1)).not.toMatchObject({
        type: 'choiceRejected',
      });
    },
  );

  it(
    "refuses a player the other player's seat with 403",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, enginePorts, gameId } = await startedRoomGame();
      const setup = await whiteSetup(enginePorts, gameId);

      // The joiner, who holds black, sends white's setup.
      const submitted = await submitPlayerChoice(store, {
        gameId,
        playerChoice: setup,
        side: 'white',
        subject: roomJoiner,
      });

      expect(submitted).toStrictEqual({
        message: 'Seat not assigned to this player',
        status: 403,
        success: false,
      });
    },
  );

  it(
    'answers 404 for a room that is not hosted',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store } = await hostedRoom();

      const joined = await joinRoom(store, roomJoiner, 'no-such-room', {
        armyId: blackArmyId,
      });

      expect(joined).toStrictEqual({
        message: 'Room not found',
        status: 404,
        success: false,
      });
      // Asking after an unknown id leaves nothing behind.
      expect(store.submitQueues.has('no-such-room')).toBe(false);
    },
  );

  it(
    'answers 404 to a second player joining a room already joined',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Two players join at once; the room's queue takes them in turn.
      const { store, roomId } = await hostedRoom();
      const [first, second] = await Promise.all([
        joinRoom(store, roomJoiner, roomId, { armyId: blackArmyId }),
        joinRoom(store, 'auth0|late', roomId, { armyId: blackArmyId }),
      ]);

      // The first has the seat; the second finds a game, not a room.
      expect(first).toMatchObject({ success: true });
      expect(second).toStrictEqual({
        message: 'Room not found',
        status: 404,
        success: false,
      });
      expect(getSeatSubject(store, roomId, 'black')).toBe('auth0|joiner');
    },
  );

  it(
    'refuses the creator their own room with 409',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { store, roomId } = await hostedRoom();

      const joined = await joinRoom(store, roomCreator, roomId, {
        armyId: blackArmyId,
      });

      expect(joined).toStrictEqual({
        message: 'You cannot join your own room',
        status: 409,
        success: false,
      });
    },
  );

  it(
    'refuses a room whose creator has disconnected with 409, and keeps the room',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The creator's socket closes, as on a page reload.
      const { store, roomId, creatorSeat } = await hostedRoom();
      unregisterSeatConnection(store, creatorSeat.connection);

      const joined = await joinRoom(store, roomJoiner, roomId, {
        armyId: blackArmyId,
      });

      expect(joined).toStrictEqual({
        message: 'The room is not open just now; try again in a moment',
        status: 409,
        success: false,
      });
      // Still a room: the creator may come back to it.
      expect(store.metaByGameId.get(roomId)).toMatchObject({ kind: 'room' });
    },
  );

  it(
    "names a fault in the joiner's own army as theirs, with 400",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The joiner names an empty army, which no mode allows.
      const { store, roomId } = await hostedRoom();
      const emptyArmyId = '550e8400-e29b-41d4-a716-446655440009';
      store.ownedArmyStorage = ownedArmyStorage({
        [emptyArmyId]: army(emptyArmyId),
        [whiteArmyId]: miniArmy(whiteArmyId),
      });

      const joined = await joinRoom(store, roomJoiner, roomId, {
        armyId: emptyArmyId,
      });

      expect(joined).toMatchObject({ status: 400, success: false });
      assert.ok(!joined.success);
      expect(joined.message.startsWith('Your army: ')).toBe(true);
      // The room is untouched, for a player with a legal army.
      expect(store.metaByGameId.get(roomId)).toMatchObject({ kind: 'room' });
    },
  );

  it(
    "closes a room whose creator's army no longer passes, telling the joiner nothing of why",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Since the room opened, the creator's army has been emptied; the
      // joiner's is still legal.
      const { store, roomId, creatorSeat } = await hostedRoom();
      store.ownedArmyStorage = ownedArmyStorage({
        [blackArmyId]: miniArmy(blackArmyId),
        [whiteArmyId]: army(whiteArmyId),
      });

      const joined = await joinRoom(store, roomJoiner, roomId, {
        armyId: blackArmyId,
      });

      // No card or unit of the creator's is named to the joiner.
      expect(joined).toStrictEqual({
        message: 'This room can no longer be played and has been closed',
        status: 409,
        success: false,
      });
      expect(store.metaByGameId.has(roomId)).toBe(false);
      expect(creatorSeat.connection.close).toHaveBeenCalledWith(
        'The game is no longer hosted',
      );
    },
  );
});
