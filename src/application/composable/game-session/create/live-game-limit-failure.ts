import type { ErrorSignature } from '@ports';
import type { GameSessionStore } from '../session/game-session-store';
import { sessionSubjects } from '../session/session-subjects';
import { MAX_LIVE_GAMES_PER_SUBJECT } from './max-live-games-per-subject';

/**
 * Refuse a new game to a subject who already holds the most live games.
 *
 * Every use case that hosts a game for a subject calls this before reading
 * any army. A game counts for the subject it was made for: the human of a
 * vs-bot game, the creator of a bot-vs-bot game or of a room, and both players
 * of a game between two. It counts until it is evicted, finished or not, since
 * an ended game is held in memory the same as one in play.
 *
 * @param store - Live-game memory, whose session meta names each game's subject.
 * @param subject - Auth subject asking to create a game.
 * @returns A 429 envelope at the cap, otherwise undefined.
 */
const liveGameLimitFailure = (
  store: GameSessionStore,
  subject: string,
): ErrorSignature | undefined => {
  // Each kind of game names its subjects in different fields; `sessionSubjects`
  // reads them.
  const held = [...store.metaByGameId.values()].filter((meta) =>
    sessionSubjects(meta).includes(subject),
  ).length;
  // Below the cap the subject may create one more.
  if (held < MAX_LIVE_GAMES_PER_SUBJECT) {
    return undefined;
  }
  // 429: the subject may create again once one of their games is evicted.
  const refused: ErrorSignature = {
    message: 'Too many live games',
    status: 429,
    success: false,
  };
  return refused;
};

export { liveGameLimitFailure };
