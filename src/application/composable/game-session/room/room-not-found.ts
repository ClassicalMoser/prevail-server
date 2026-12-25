import type { ErrorSignature } from '@ports';

/**
 * The answer when a room cannot be joined because it is not there.
 *
 * A room id that was never made, one already joined (it is a game now), and
 * one closed because its creator left or it waited too long all read the same
 * to a player trying to join: the room is gone.
 *
 * @returns A 404 envelope.
 */
const roomNotFound = (): ErrorSignature => {
  const missing: ErrorSignature = {
    message: 'Room not found',
    status: 404,
    success: false,
  };
  return missing;
};

export { roomNotFound };
