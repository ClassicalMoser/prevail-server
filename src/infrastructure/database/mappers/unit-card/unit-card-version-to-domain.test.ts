import type { UnitCardVersionDb } from '@infrastructure/database/db-types';
import { unitCardVersionMapperToDomain } from './unit-card-version-to-domain';
import { tempUnits } from '@testing';

describe('unitCardVersionMapperToDomain function', () => {
  it(
    'rebuilds the version string from the columns, not the definition',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A catalog unit type; its fields fill a database row's definition
      // column.
      const unitType = tempUnits[0];
      const row: UnitCardVersionDb = {
        unit_card_id: unitType.id,
        unit_card_version_id: `${unitType.id}-v`,
        unit_card_artwork_url: 'https://assets.example/unit.png',
        // The row's name and artwork column differ from the catalog unit, so
        // the test shows the columns win.
        unit_card_name: 'Renamed',
        unit_card_definition: {
          traits: unitType.traits,
          stats: unitType.stats,
          cost: unitType.cost,
          limit: 4,
          morale: unitType.morale,
        },
        version_major: 8,
        version_minor: 0,
        version_patch: 1,
      };

      // Version columns 8.0.1 are not written anywhere in the definition.
      const mapped = unitCardVersionMapperToDomain(row);

      // Name, image and version come from the columns; limit comes from the
      // definition.
      expect(mapped).toMatchObject({
        id: unitType.id,
        name: 'Renamed',
        imageUrl: 'https://assets.example/unit.png',
        version: '8.0.1',
        limit: 4,
      });
    },
  );

  it(
    'throws on a stored definition that is not an object of unit fields',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The definition column holds JSON text for a bare string, as a bad
      // migration or a hand edit could leave it.
      const row: UnitCardVersionDb = {
        unit_card_id: 'unit-a',
        unit_card_version_id: 'unit-a-v1',
        unit_card_artwork_url: null,
        unit_card_name: 'Archers',
        // The row type says the driver hands back the definition's fields;
        // this row is the case where storage holds something else.
        unit_card_definition: JSON.stringify('archers') as never, // a value the row type forbids, on purpose
        version_major: 1,
        version_minor: 0,
        version_patch: 0,
      };

      // The read fails by name, rather than spreading a string's characters
      // into a unit type that army builders and games would then load.
      expect(() => unitCardVersionMapperToDomain(row)).toThrow(
        'Stored unit card version unit-a-v1 definition is not the shape this server reads',
      );
    },
  );
});
