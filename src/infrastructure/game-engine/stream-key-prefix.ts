/**
 * The start every `streamKey` of one game shares, across all its rounds.
 *
 * Evicting a game drops its streams and snapshots for every round, and the
 * in-memory storages key those by `streamKey`. A game id holds no colon (it
 * is a UUID), so this prefix matches that game's keys and no other game's.
 *
 * @param gameId - Game identifier.
 * @returns `{gameId}:`.
 */
const streamKeyPrefix = (gameId: string): string => {
  const prefix = `${gameId}:`;
  return prefix;
};

export { streamKeyPrefix };
