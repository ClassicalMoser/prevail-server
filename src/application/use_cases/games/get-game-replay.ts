import type { Game } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports';
import type { GameSessionStore } from '@application/composable/game-session/session/game-session-store';

/** Not yet implemented; its spec is committed first. */
const getGameReplay = async (
  _store: GameSessionStore,
  _subject: string,
  _gameId: string,
): Promise<DataErrorSignature<Game>> => {
  throw new Error('getGameReplay: not implemented');
};

export { getGameReplay };
