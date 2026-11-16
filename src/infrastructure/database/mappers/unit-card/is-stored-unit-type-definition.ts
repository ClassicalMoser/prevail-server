import type { PartialUnitType } from '@infrastructure/database/db-types';
import { isJsonObject } from '@infrastructure/database/is-json-object';

/**
 * Whether a parsed definition column holds the fields a unit type is read
 * from.
 *
 * `unitCardVersionMapperToDomain` spreads the definition into a unit type, so
 * a field missing here would be missing from every unit an army builder or a
 * game loads. This checks that each field is there and of the right kind. It
 * does not run `unitTypeSchema`: a version stored under older rules must
 * still read, so an army holding it loads and can be repaired; legality is
 * checked when a game is created.
 *
 * @param value - The parsed definition column.
 * @returns True when every definition field is present and of the right kind.
 */
const isStoredUnitTypeDefinition = (
  value: unknown,
): value is PartialUnitType => {
  if (!isJsonObject(value)) {
    return false;
  }
  // Numbers an army is costed and capped by, and a rout is resolved by.
  const numbersPresent =
    typeof value.cost === 'number' &&
    typeof value.limit === 'number' &&
    typeof value.morale === 'number';
  // Traits are a list; stats are one object of named numbers.
  const partsPresent = Array.isArray(value.traits) && isJsonObject(value.stats);
  const isDefinition = numbersPresent && partsPresent;
  return isDefinition;
};

export { isStoredUnitTypeDefinition };
