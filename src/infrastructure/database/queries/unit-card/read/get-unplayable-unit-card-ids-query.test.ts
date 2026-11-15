import { recordedSql } from '@testing';
import { getUnplayableUnitCardIdsQuery } from './get-unplayable-unit-card-ids-query';

describe('getUnplayableUnitCardIdsQuery function', () => {
  it(
    'binds the unit ids once and judges certification against the newest rules version',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A recorded tag stands in for postgres; storage says unit-2 is not playable.
      const recorded = recordedSql([{ unit_card_id: 'unit-2' }]);
      const rows = await getUnplayableUnitCardIdsQuery(recorded.sql, [
        'unit-1',
        'unit-2',
      ]);
      const call = recorded.calls[0];

      // The newest rules version is picked inside the statement.
      expect(call?.text).toContain('FROM rules_versions');
      // A card counts as unplayable when no certification row matches it.
      expect(call?.text).toContain('NOT EXISTS');
      expect(call?.values).toStrictEqual([['unit-1', 'unit-2']]);
      expect(rows).toStrictEqual([{ unit_card_id: 'unit-2' }]);
    },
  );
});
