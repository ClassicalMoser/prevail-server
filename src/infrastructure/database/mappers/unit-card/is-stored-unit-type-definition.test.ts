import { isStoredUnitTypeDefinition } from './is-stored-unit-type-definition';
import { tempUnits } from '@testing';

describe('isStoredUnitTypeDefinition function', () => {
  it(
    'accepts a definition with every field a unit reads',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The definition columns of a sample unit, as publishing writes them.
      const unitType = tempUnits[0];
      const definition = {
        traits: unitType.traits,
        stats: unitType.stats,
        cost: unitType.cost,
        limit: unitType.limit,
        morale: unitType.morale,
      };

      expect(isStoredUnitTypeDefinition(definition)).toBe(true);
    },
  );

  it(
    'accepts a definition the current rules would reject',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A morale of 9 fails the unit schema, but the shape is whole: a unit
      // stored under older rules still reads, so armies holding it load.
      const unitType = tempUnits[0];
      const definition = {
        traits: unitType.traits,
        stats: unitType.stats,
        cost: unitType.cost,
        limit: unitType.limit,
        morale: 9,
      };

      expect(isStoredUnitTypeDefinition(definition)).toBe(true);
    },
  );

  it('refuses a definition with no stats', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Costs and traits alone: the unit would load unable to fight.
    const definition = { traits: [], cost: 3, limit: 2, morale: 1 };

    expect(isStoredUnitTypeDefinition(definition)).toBe(false);
  });
});
