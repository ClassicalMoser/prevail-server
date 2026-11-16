import type { ErrorSignature } from '@ports';
import { MAX_SOCKETS_PER_SEAT } from './max-sockets-per-seat';

/**
 * Refuse one more socket on a seat, or on a game's watchers, once the cap is
 * reached.
 *
 * Seat and watcher registration both call this with the number of sockets
 * already open where the new one would join. The refusal is 429: the socket
 * may open again once one of the others closes. A socket refusal sends no
 * status on the wire; its message becomes the close reason.
 *
 * @param openCount - Sockets already open on that seat, or watching that game.
 * @returns A 429 envelope at the cap, otherwise undefined.
 */
const tooManySocketsFailure = (
  openCount: number,
): ErrorSignature | undefined => {
  // Below the cap the socket is admitted; the caller goes on to register it.
  if (openCount < MAX_SOCKETS_PER_SEAT) {
    return undefined;
  }
  const refused: ErrorSignature = {
    message: 'Too many sockets already open',
    status: 429,
    success: false,
  };
  return refused;
};

export { tooManySocketsFailure };
