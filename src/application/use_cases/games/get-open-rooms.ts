import type { Room } from '@classicalmoser/prevail-contracts';
import type { DataErrorSignature } from '@ports';
import { roomIsOpen } from '@application/composable/game-session/room/room-is-open';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';

/**
 * List the rooms a subject may join now.
 *
 * A room is listed while its creator is connected and waiting. The caller's
 * own room is left out, since they cannot join it. Each is shown by its id
 * and mode only: never the army, which lists a hand, never the creator, since
 * there is no player name to show, and never a side, so a player cannot pick
 * their side by picking a room.
 *
 * @param store - Live-game memory.
 * @param subject - Auth subject asking for the list.
 * @returns The open rooms, oldest first.
 */
const getOpenRooms = async (
  store: GameSessionStore,
  subject: string,
): Promise<DataErrorSignature<Room[]>> => {
  const rooms: Room[] = [];
  // A Map keeps insertion order, so the room that has waited longest is first.
  for (const [gameId, meta] of store.metaByGameId) {
    // Only rooms, only other players', and only while the creator is there:
    // a room whose creator has left for the moment cannot be joined.
    if (
      meta.kind === 'room' &&
      meta.creatorSubject !== subject &&
      roomIsOpen(store, gameId)
    ) {
      rooms.push({ gameMode: meta.gameMode, id: gameId });
    }
  }
  const listed: DataErrorSignature<Room[]> = { data: rooms, success: true };
  return listed;
};

export { getOpenRooms };
