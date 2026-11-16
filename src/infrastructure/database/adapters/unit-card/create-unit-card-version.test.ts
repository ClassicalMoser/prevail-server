import { recordedSql, tempUnits } from '@testing';
import { createUnitCardVersion } from './create-unit-card-version';

describe('createUnitCardVersion function', () => {
  it(
    'answers 404 and inserts nothing when the unit card is unknown',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The existence check finds no card, so this id is unknown.
      const recorded = recordedSql([]);

      await expect(
        // A catalog unit from the sample set, offered as a new version of a
        // card the database does not have.
        createUnitCardVersion(recorded.sql, tempUnits[0]),
      ).resolves.toStrictEqual({
        message: 'Unit card not found',
        status: 404,
        success: false,
      });
      // Only the existence check ran; no version was written.
      expect(recorded.calls).toHaveLength(1);
    },
  );

  it(
    'answers 400 and inserts nothing for a version number the table cannot hold',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The card exists, so only the version stands in the way.
      const recorded = recordedSql([{ unit_card_id: tempUnits[0].id }]);
      // Each version part is stored as a smallint, which stops at 32767.
      const card = { ...tempUnits[0], version: '1.0.40000' };

      await expect(
        createUnitCardVersion(recorded.sql, card),
      ).resolves.toStrictEqual({
        message: 'Each part of a card version must be at most 32767',
        status: 400,
        success: false,
      });
      // Only the existence check ran; no version was written.
      expect(recorded.calls).toHaveLength(1);
    },
  );
});
