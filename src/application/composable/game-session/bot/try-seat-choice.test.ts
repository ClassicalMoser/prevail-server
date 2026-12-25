import { createBot } from '@classicalmoser/prevail-rules/bot';
import { createInitialGameState } from '@classicalmoser/prevail-rules/domain';
import {
  blackMiniStarterArmy,
  whiteMiniStarterArmy,
} from '@classicalmoser/prevail-rules/sampleValues';
import { recordingLogger } from '@testing';
import { trySeatChoice } from './try-seat-choice';

/** A fresh mini game. It opens with white owing its setup. */
const openingState = createInitialGameState({
  blackArmy: blackMiniStarterArmy,
  gameMode: 'mini',
  whiteArmy: whiteMiniStarterArmy,
});

describe('trySeatChoice function', () => {
  it(
    'logs and returns undefined when the rules bot throws',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Silence and capture the error log; the failure is reported, not thrown to the caller.
      const logger = recordingLogger();
      // Black owes nothing at the opening, so the rules bot throws.
      const choice = trySeatChoice({
        bot: createBot(),
        gameId: 'game-1',
        logger,
        seat: 'black',
        state: openingState,
      });

      expect(choice).toBeUndefined();
      expect(logger.errors).toHaveLength(1);
    },
  );

  it(
    'names the seat and the game in the logged line',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Black owes nothing at the opening, so the rules bot throws.
      const logger = recordingLogger();
      trySeatChoice({
        bot: createBot(),
        gameId: 'game-1',
        logger,
        seat: 'black',
        state: openingState,
      });

      expect(logger.errors[0]).toContain(
        'trySeatChoice: the rules bot threw for black in game game-1',
      );
    },
  );
});
