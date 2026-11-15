import { recordedSql, rowsForStatement } from '@testing';
import { getUnplayableCardIds } from './get-unplayable-card-ids';

describe('getUnplayableCardIds function', () => {
  it(
    'answers the uncertified unit and command card ids storage returns',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Each catalog's query answers one unplayable id; the recorded tag tells
      // the two statements apart by the table they read.
      const recorded = recordedSql((text) => [
        ...rowsForStatement('FROM unit_card_versions', [
          { unit_card_id: 'unit-2' },
        ])(text),
        ...rowsForStatement('FROM command_card_versions', [
          { command_card_id: 'card-1' },
        ])(text),
      ]);

      await expect(
        getUnplayableCardIds(recorded.sql, {
          commandCardIds: ['card-1'],
          unitCardIds: ['unit-1', 'unit-2'],
        }),
      ).resolves.toStrictEqual({ data: ['unit-2', 'card-1'], success: true });
    },
  );

  it(
    'sends no statement for an army with no cards',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An empty army holds nothing that could be unplayable.
      const recorded = recordedSql();
      const result = await getUnplayableCardIds(recorded.sql, {
        commandCardIds: [],
        unitCardIds: [],
      });

      expect(result).toStrictEqual({ data: [], success: true });
      expect(recorded.calls).toStrictEqual([]);
    },
  );
});
