import type { PlayerSide } from '@classicalmoser/prevail-rules/domain';
import { randomInt } from 'node:crypto';

/**
 * Pick a side at random, each as likely as the other.
 *
 * This is how a room's creator gets their side: no player chooses one, so
 * neither can take the side they prefer.
 *
 * @returns White or black.
 */
const randomSide = (): PlayerSide => {
  const side: PlayerSide = randomInt(2) === 0 ? 'white' : 'black';
  return side;
};

export { randomSide };
