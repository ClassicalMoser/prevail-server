import type { Army, GameModeName } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';
import { armiesCompositionFailure } from '../create/armies-composition-failure';
import { armiesPlayabilityFailure } from '../create/armies-playability-failure';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Refuse one player's own army that cannot be played in a game mode.
 *
 * A room's two armies are named by two players at two times, and neither may
 * learn anything of the other's: an army lists its hand. So each is checked by
 * itself, and its failure is worded for the player who named it, where
 * `createVsBotGame` checks a pair and words the failure by side.
 *
 * @param store - Live-game memory, whose army storage knows which cards are playable.
 * @param army - The army the player named.
 * @param gameMode - The mode the game will be played in.
 * @returns A 400 envelope naming the fault as the player's own, otherwise undefined.
 */
const ownArmyFailure = async (
  store: GameSessionStore,
  army: Army,
  gameMode: GameModeName,
): Promise<ErrorSignature | undefined> => {
  // The two checks are written for the pair of armies in a game. The one army
  // stands in both places, so a fault is found once and always reported as
  // White's, the side each check reads first.
  const failure =
    armiesCompositionFailure(army, army, gameMode) ??
    (await armiesPlayabilityFailure(store, army, army));
  if (failure === undefined) {
    return undefined;
  }

  // The side label means nothing here, and in a room the player may be on
  // black: the fault is reported as theirs. A failure that names no side (the
  // storage itself failing) is passed on as it is.
  const own: ErrorSignature = {
    ...failure,
    message: failure.message.replace(/^White army/u, 'Your army'),
  };
  return own;
};

export { ownArmyFailure };
