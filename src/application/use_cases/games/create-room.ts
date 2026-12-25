import type {
  CreateRoomBody,
  JoinedRoom,
} from '@classicalmoser/prevail-contracts';
import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports';
import { randomUUID } from 'node:crypto';
import { hostedGameLimitFailure } from '@application/composable/game-session/create/hosted-game-limit-failure';
import { liveGameLimitFailure } from '@application/composable/game-session/create/live-game-limit-failure';
import { loadOwnedArmy } from '@application/composable/game-session/create/load-owned-army';
import { closeRoomsOf } from '@application/composable/game-session/room/close-rooms-of';
import { ownArmyFailure } from '@application/composable/game-session/room/own-army-failure';
import { randomSide } from '@application/composable/game-session/room/random-side';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { touchSession } from '@application/composable/game-session/session/touch-session';

/**
 * Open a room: a live game for one player that waits for a second to join.
 *
 * The creator names a mode and one of their own armies, and is given a side
 * at random: no player chooses one, and whoever joins gets the other. The
 * side is settled here, not at the join, because the creator waits on a seat
 * socket, and a seat socket is for one side. The army must
 * pass that mode's composition rules and every card in it must be playable,
 * so a room is never listed that could not be played. No game is made yet:
 * the room holds the army's id, not the army, and `joinRoom` builds the game
 * from both armies when a second player arrives.
 *
 * A player has one room at a time, so opening another closes the last. The
 * returned id is the game's id once the room is joined; the creator opens
 * their seat's socket on it and waits there.
 *
 * @param store - Live-game memory.
 * @param subject - Auth subject of the creating player.
 * @param body - Mode and army id from the create contract.
 * @param pickSide - Picks the creator's side. Defaults to an even chance of
 *   each; specs pass their own.
 * @returns The room's id and the creator's side, or an error envelope (429
 *   at the subject's live-game cap, 503 at the server's).
 */
const createRoom = async (
  store: GameSessionStore,
  subject: string,
  body: CreateRoomBody,
  pickSide: () => PlayerSide = randomSide,
): Promise<DataErrorSignature<JoinedRoom>> => {
  // One room per player: a room left open by an earlier visit is closed
  // rather than left listed with nobody looking at it. Done before the limits
  // are counted, so replacing a room never trips them.
  closeRoomsOf(store, subject);

  // A room counts as a live game for its creator and for the server, so
  // opening rooms in a loop cannot grow memory without limit. Checked before
  // any army is read.
  const crowded = liveGameLimitFailure(store, subject);
  if (crowded !== undefined) {
    return crowded;
  }
  const full = hostedGameLimitFailure(store);
  if (full !== undefined) {
    return full;
  }

  // The army must already belong to the creating subject; a missing one is
  // the storage's own answer.
  const owned = await loadOwnedArmy(
    store,
    subject,
    body.armyId,
    (failure) => failure,
  );
  if (!owned.success) {
    return owned;
  }

  // Checked now, alone, so the creator learns of a fault in their own army
  // here and not from a room nobody can join.
  const unplayable = await ownArmyFailure(store, owned.data, body.gameMode);
  if (unplayable !== undefined) {
    return unplayable;
  }

  // Only the army's id is kept: no hand sits in a waiting room.
  const roomId = randomUUID();
  const creatorSide = pickSide();
  store.metaByGameId.set(roomId, {
    createdAt: store.now(),
    creatorArmyId: body.armyId,
    creatorSide,
    creatorSubject: subject,
    gameMode: body.gameMode,
    kind: 'room',
  });
  // The creator has until the abandon limit to open their socket; the time
  // runs from now.
  touchSession(store, roomId);

  const created: DataErrorSignature<JoinedRoom> = {
    data: { gameId: roomId, side: creatorSide },
    success: true,
  };
  return created;
};

export { createRoom };
