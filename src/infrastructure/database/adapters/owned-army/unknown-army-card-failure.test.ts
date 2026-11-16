import {
  recordedSql,
  rowsForStatement,
  tempCommandCards,
  tempUnits,
} from '@testing';
import { unknownArmyCardFailure } from './unknown-army-card-failure';

describe('unknownArmyCardFailure function', () => {
  it(
    'answers nothing, and queries nothing, for an empty army',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An army with no cards names nothing the catalog could lack.
      const recorded = recordedSql();

      const failure = await unknownArmyCardFailure(recorded.sql, {
        commandCards: [],
        units: [],
      });

      expect(failure).toBeUndefined();
      expect(recorded.calls).toHaveLength(0);
    },
  );

  it(
    'answers nothing when the catalog holds every card',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Each card table answers the one id it is asked about.
      const unit = { ...tempUnits[0], id: 'unit-1' };
      const card = { ...tempCommandCards[0], id: 'command-1' };
      const recorded = recordedSql((text) => [
        ...rowsForStatement('FROM unit_cards', [{ unit_card_id: 'unit-1' }])(
          text,
        ),
        ...rowsForStatement('FROM command_cards', [
          { command_card_id: 'command-1' },
        ])(text),
      ]);

      const failure = await unknownArmyCardFailure(recorded.sql, {
        commandCards: [card],
        units: [{ unitType: unit, count: 1 }],
      });

      expect(failure).toBeUndefined();
    },
  );

  it(
    'answers 400 naming a command card the catalog lacks',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // No card table answers a row, and the army holds only a command card.
      const recorded = recordedSql();
      const card = { ...tempCommandCards[0], name: 'Lost Orders' };

      const failure = await unknownArmyCardFailure(recorded.sql, {
        commandCards: [card],
        units: [],
      });

      expect(failure).toStrictEqual({
        message: 'Command card not found: Lost Orders',
        status: 400,
        success: false,
      });
    },
  );
});
