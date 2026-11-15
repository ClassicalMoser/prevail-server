import { recordedSql } from '@testing';
import { getUnplayableCommandCardIdsQuery } from './get-unplayable-command-card-ids-query';

describe('getUnplayableCommandCardIdsQuery function', () => {
  it(
    'binds the command card ids once and judges certification against the newest rules version',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A recorded tag stands in for postgres; storage says card-2 is not playable.
      const recorded = recordedSql([{ command_card_id: 'card-2' }]);
      const rows = await getUnplayableCommandCardIdsQuery(recorded.sql, [
        'card-1',
        'card-2',
      ]);
      const call = recorded.calls[0];

      // The newest rules version is picked inside the statement.
      expect(call?.text).toContain('FROM rules_versions');
      // A card counts as unplayable when no certification row matches it.
      expect(call?.text).toContain('NOT EXISTS');
      expect(call?.values).toStrictEqual([['card-1', 'card-2']]);
      expect(rows).toStrictEqual([{ command_card_id: 'card-2' }]);
    },
  );
});
