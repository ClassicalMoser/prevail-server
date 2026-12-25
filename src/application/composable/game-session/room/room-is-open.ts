import type { GameSessionStore } from '../session/game-session-store';

/**
 * Whether a room's creator is connected and waiting right now.
 *
 * A room is listed and may be joined only while this holds, so a player never
 * joins a room whose creator has left: the game would start against nobody.
 *
 * @param store - Live-game memory, holding each session's open seat sockets.
 * @param roomId - The room asked about.
 * @returns True while at least one socket is open on the creator's seat.
 */
const roomIsOpen = (store: GameSessionStore, roomId: string): boolean => {
  // Only the creator can open a socket on a room, so any socket is theirs.
  const open = (store.connections.get(roomId)?.size ?? 0) > 0;
  return open;
};

export { roomIsOpen };
