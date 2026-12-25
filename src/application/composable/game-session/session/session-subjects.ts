import type { GameSessionMeta } from './game-session-meta';

/**
 * The subjects a hosted session belongs to.
 *
 * `liveGameLimitFailure` counts a session against each of them: the human of
 * a vs-bot game, the creator of a bot-vs-bot game or of a room, and both
 * players of a game between two.
 *
 * @param meta - The session's record.
 * @returns The Auth0 subjects holding the session.
 */
const sessionSubjects = (meta: GameSessionMeta): readonly string[] => {
  // Each kind of session names its subjects in different fields.
  if (meta.kind === 'vsBot') {
    const human = [meta.humanSubject];
    return human;
  }
  if (meta.kind === 'pvp') {
    // A game between two players is held by both, so neither can pile up
    // games by always being the one who joins.
    const players = [meta.whiteSubject, meta.blackSubject];
    return players;
  }
  // A bot-vs-bot game and a room each have a creator and nobody else.
  const creator = [meta.creatorSubject];
  return creator;
};

export { sessionSubjects };
