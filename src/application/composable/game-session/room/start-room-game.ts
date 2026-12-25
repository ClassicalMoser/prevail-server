import type { Army } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';
import { randomUUID } from 'node:crypto';
import { buildNewGame } from '../create/build-new-game';
import { persistNewGame } from '../create/persist-new-game';
import { getConnections } from '../fanout/get-connections';
import { sendSeatRecord } from '../fanout/send-seat-record';
import type { RoomSessionMeta } from '../session/game-session-meta';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Turn a room into a game between its creator and the player who joined.
 *
 * `joinRoom` calls this on the room's queue once both armies have passed
 * their checks. The game takes the room's id, so the creator's open socket is
 * already on the right game, and is sent the game record as its first message.
 *
 * @param store - Live-game memory.
 * @param input - The room, its record, both armies, and the joining subject.
 * @returns A 500 envelope when the game could not be saved, otherwise undefined.
 */
const startRoomGame = async (
  store: GameSessionStore,
  input: {
    roomId: string;
    room: RoomSessionMeta;
    creatorArmy: Army;
    joinerArmy: Army;
    joinerSubject: string;
  },
): Promise<ErrorSignature | undefined> => {
  const { room } = input;
  const creatorIsWhite = room.creatorSide === 'white';

  // Player fields on the game are UUIDs, and an Auth0 subject is not one, so
  // each seat gets a fresh id; the subjects stay in session meta for seat auth.
  const game = buildNewGame({
    blackArmy: creatorIsWhite ? input.joinerArmy : input.creatorArmy,
    blackPlayerId: randomUUID(),
    gameId: input.roomId,
    gameMode: room.gameMode,
    whiteArmy: creatorIsWhite ? input.creatorArmy : input.joinerArmy,
    whitePlayerId: randomUUID(),
  });
  const failure = await persistNewGame(store, game);
  if (failure !== undefined) {
    return failure;
  }

  // The room's record gives way to the game's: from here each subject may
  // open their own seat, and the id is no longer listed or joinable.
  store.metaByGameId.set(input.roomId, {
    blackSubject: creatorIsWhite ? input.joinerSubject : room.creatorSubject,
    gameMode: room.gameMode,
    kind: 'pvp',
    whiteSubject: creatorIsWhite ? room.creatorSubject : input.joinerSubject,
  });

  // The creator has been waiting on their seat's socket with nothing sent.
  // The game record is its first message, as for any seat that opens.
  for (const connection of getConnections(store, input.roomId)) {
    await sendSeatRecord(store, connection, room.gameMode);
  }
  return undefined;
};

export { startRoomGame };
