import type { ErrorSignature } from '@ports';

/**
 * The refusal for asking a room to do what only a started game can.
 *
 * A room has no game in the engine until a second player joins, so there is
 * nothing to play a choice on and no board to send. The creator's seat socket
 * is open meanwhile, and a choice, a snapshot request or a record request sent
 * on it is answered with this instead of a failed read of a game that does
 * not exist yet.
 *
 * @returns A 409 envelope: the request is sound, the room is not ready for it.
 */
const roomWaitingFailure = (): ErrorSignature => {
  const waiting: ErrorSignature = {
    message: 'The room is still waiting for a second player',
    status: 409,
    success: false,
  };
  return waiting;
};

export { roomWaitingFailure };
