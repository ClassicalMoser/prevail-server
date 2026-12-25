import type {
  JoinRoomBody,
  JoinedRoom,
} from '@classicalmoser/prevail-contracts';
import type { DataErrorSignature, ErrorSignature } from '@ports';
import { liveGameLimitFailure } from '@application/composable/game-session/create/live-game-limit-failure';
import { loadOwnedArmy } from '@application/composable/game-session/create/load-owned-army';
import { ownArmyFailure } from '@application/composable/game-session/room/own-army-failure';
import { roomIsOpen } from '@application/composable/game-session/room/room-is-open';
import { roomNotFound } from '@application/composable/game-session/room/room-not-found';
import { startRoomGame } from '@application/composable/game-session/room/start-room-game';
import { enqueue } from '@application/composable/game-session/session/enqueue';
import { evictSession } from '@application/composable/game-session/session/evict-session';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';
import { otherSide } from '@application/composable/game-session/session/other-side';

/** Told to a joiner when the room's own army no longer passes its checks. */
const ROOM_UNPLAYABLE: ErrorSignature = {
  message: 'This room can no longer be played and has been closed',
  status: 409,
  success: false,
};

/**
 * Join a room with one of the caller's armies, which starts the game.
 *
 * The room must be waiting, must be someone else's, and its creator must be
 * connected, so nobody starts a game against a player who has left. The
 * joiner's army is checked as the creator's was. The creator's army is read
 * and checked again, since it may have been edited since the room opened; a
 * fault in it closes the room, and the joiner is told only that, because
 * naming the fault would show them a card in the creator's hand.
 *
 * All of it runs on the room's queue, so two players joining at once cannot
 * both get the seat: the second finds a game, not a room.
 *
 * @param store - Live-game memory.
 * @param subject - Auth subject of the joining player.
 * @param roomId - The room to join.
 * @param body - The joiner's army id, from the join contract.
 * @returns The game's id and the joiner's side, or an error envelope: 404
 *   when there is no such room, 409 for the caller's own room, a room whose
 *   creator is away, or one closed as unplayable, 429 at the joiner's
 *   live-game cap, 400 for the joiner's own army.
 */
const joinRoom = async (
  store: GameSessionStore,
  subject: string,
  roomId: string,
  body: JoinRoomBody,
): Promise<DataErrorSignature<JoinedRoom>> => {
  // Checked before queuing: an id this server does not host gets no queue.
  if (!store.metaByGameId.has(roomId)) {
    const missing = roomNotFound();
    return missing;
  }

  const joined: DataErrorSignature<JoinedRoom> = await enqueue(
    store,
    roomId,
    async (): Promise<DataErrorSignature<JoinedRoom>> => {
      // Read on the queue: a join that ran just before this one has already
      // turned the room into a game, which is no longer a room to join.
      const room = store.metaByGameId.get(roomId);
      if (room === undefined || room.kind !== 'room') {
        const missing = roomNotFound();
        return missing;
      }
      // A game needs two players.
      if (room.creatorSubject === subject) {
        return {
          message: 'You cannot join your own room',
          status: 409,
          success: false,
        };
      }
      // The creator's socket closed a moment ago (a reload, a dropped
      // connection). The room is kept for them briefly, but a game started
      // now would open on an empty seat.
      if (!roomIsOpen(store, roomId)) {
        return {
          message: 'The room is not open just now; try again in a moment',
          status: 409,
          success: false,
        };
      }
      // The game will count as the joiner's too, so they are held to the
      // same limit as a player creating one.
      const crowded = liveGameLimitFailure(store, subject);
      if (crowded !== undefined) {
        return crowded;
      }

      // The joiner's army must be theirs, legal for the room's mode, and
      // playable; a fault in it is reported to them as their own.
      const joinerArmy = await loadOwnedArmy(
        store,
        subject,
        body.armyId,
        (failure) => failure,
      );
      if (!joinerArmy.success) {
        return joinerArmy;
      }
      const joinerFault = await ownArmyFailure(
        store,
        joinerArmy.data,
        room.gameMode,
      );
      if (joinerFault !== undefined) {
        return joinerFault;
      }

      // The creator's army, as it stands now. It passed when the room was
      // opened; if it has since been edited, archived or had a card withdrawn,
      // the room cannot be played by anyone and is closed. The joiner is told
      // nothing of why: the reason would name a card in the creator's hand.
      const creatorArmy = await loadOwnedArmy(
        store,
        room.creatorSubject,
        room.creatorArmyId,
        (failure) => failure,
      );
      const creatorFault = creatorArmy.success
        ? await ownArmyFailure(store, creatorArmy.data, room.gameMode)
        : creatorArmy;
      if (!creatorArmy.success || creatorFault !== undefined) {
        evictSession(store, roomId);
        return ROOM_UNPLAYABLE;
      }

      const failure = await startRoomGame(store, {
        creatorArmy: creatorArmy.data,
        joinerArmy: joinerArmy.data,
        joinerSubject: subject,
        room,
        roomId,
      });
      if (failure !== undefined) {
        return failure;
      }

      // The joiner takes the seat the creator left free, and opens its socket.
      const seated: JoinedRoom = {
        gameId: roomId,
        side: otherSide(room.creatorSide),
      };
      return { data: seated, success: true };
    },
  );
  return joined;
};

export { joinRoom };
