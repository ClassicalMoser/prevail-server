import assert from 'node:assert/strict';
import type { EnginePorts } from '@classicalmoser/prevail-rules/application';
import { createRoom, joinRoom, registerSeatConnection } from '@application';
import type { GameSessionStore } from '@application';
import type { GameSeatConnection } from '@ports';
import { blackArmyId, miniArmy, whiteArmyId } from './game-session-armies';
import { liveGameStore } from './live-game-store';
import { seatConnection } from './seat-connection';

/** Subject that opens every hosted room; the fixture gives them white. */
const roomCreator = 'auth0|creator';

/** Subject that joins a hosted room, taking black. */
const roomJoiner = 'auth0|joiner';

/** A seat socket and what it has been sent. */
interface RecordingSeat {
  connection: GameSeatConnection;
  sent: unknown[];
}

/**
 * A live-game store with a mini room opened by `roomCreator` on white, whose
 * seat socket is already connected and waiting.
 *
 * The store holds a mini-legal army under each fixture id; the fixture army
 * storage hands either to any subject, so the creator opens with the white one
 * and a joiner names the black one.
 *
 * @returns The store, its engine ports, the room id, and the creator's socket.
 */
const hostedRoom = async (): Promise<{
  store: GameSessionStore;
  enginePorts: EnginePorts;
  roomId: string;
  creatorSeat: RecordingSeat;
}> => {
  const { store, enginePorts } = liveGameStore({
    [blackArmyId]: miniArmy(blackArmyId),
    [whiteArmyId]: miniArmy(whiteArmyId),
  });
  // The side is the server's to pick; the fixture fixes it so specs know
  // which seat is whose.
  const created = await createRoom(
    store,
    roomCreator,
    { armyId: whiteArmyId, gameMode: 'mini' },
    () => 'white',
  );
  // A room that failed to open would make every later step meaningless, so the
  // fixture fails at once.
  assert.ok(created.success);
  const creatorSeat = seatConnection({
    gameId: created.data.gameId,
    side: 'white',
    subject: roomCreator,
  });
  const registered = await registerSeatConnection(
    store,
    creatorSeat.connection,
  );
  assert.ok(registered.success);
  const hosted = {
    creatorSeat,
    enginePorts,
    roomId: created.data.gameId,
    store,
  };
  return hosted;
};

/**
 * A hosted room that `roomJoiner` has joined on black, with both seat sockets
 * connected: a game between two players, about to begin.
 *
 * @returns The store, its engine ports, the game id, and both sockets.
 */
const startedRoomGame = async (): Promise<{
  store: GameSessionStore;
  enginePorts: EnginePorts;
  gameId: string;
  creatorSeat: RecordingSeat;
  joinerSeat: RecordingSeat;
}> => {
  const { store, enginePorts, roomId, creatorSeat } = await hostedRoom();
  const joined = await joinRoom(store, roomJoiner, roomId, {
    armyId: blackArmyId,
  });
  assert.ok(joined.success);
  const joinerSeat = seatConnection({
    gameId: roomId,
    side: 'black',
    subject: roomJoiner,
  });
  const registered = await registerSeatConnection(store, joinerSeat.connection);
  assert.ok(registered.success);
  const started = {
    creatorSeat,
    enginePorts,
    gameId: roomId,
    joinerSeat,
    store,
  };
  return started;
};

export { hostedRoom, roomCreator, roomJoiner, startedRoomGame };
