import type { ErrorSignature } from '@ports';
import type { GameSessionStore } from '../session/game-session-store';
import { MAX_HOSTED_GAMES } from './max-hosted-games';

/**
 * Refuse a new game while the server already hosts the most it will hold.
 *
 * Every create use case calls this beside `liveGameLimitFailure`, before
 * reading any army. That one bounds a single subject; this bounds the server,
 * so many subjects each within their own limit cannot exhaust its memory.
 * Everything hosted counts, finished or not, until it is evicted.
 *
 * @param store - Live-game memory, whose session meta has one entry per hosted game.
 * @returns A 503 envelope at the cap, otherwise undefined.
 */
const hostedGameLimitFailure = (
  store: GameSessionStore,
): ErrorSignature | undefined => {
  // Below the cap there is room for one more.
  if (store.metaByGameId.size < MAX_HOSTED_GAMES) {
    return undefined;
  }

  // 503, not 429: the caller did nothing wrong and holds no game they could
  // close to make room. A game can be created again once any is evicted.
  const refused: ErrorSignature = {
    message: 'The server is hosting as many games as it can; try again shortly',
    status: 503,
    success: false,
  };
  return refused;
};

export { hostedGameLimitFailure };
