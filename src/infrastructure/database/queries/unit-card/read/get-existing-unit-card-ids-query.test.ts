import { recordedSql } from '@testing';
import { getExistingUnitCardIdsQuery } from './get-existing-unit-card-ids-query';

describe('getExistingUnitCardIdsQuery function', () => {
  it(
    'looks up the named ids in the unit card table',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const produced = [{ unit_card_id: 'card-1' }];
      // A recorded tag stands in for postgres; the test pins the statement
      // shape, not database behaviour.
      const recorded = recordedSql(produced);
      const rows = await getExistingUnitCardIdsQuery(recorded.sql, [
        'card-1',
        'card-2',
      ]);
      const call = recorded.calls[0];

      // Existence is the card table itself, not any one version of a card.
      expect(call?.text).toContain('FROM unit_cards');
      // The ids are bound as one array parameter.
      expect(call?.values).toStrictEqual([['card-1', 'card-2']]);
      expect(rows).toStrictEqual(produced);
    },
  );
});
