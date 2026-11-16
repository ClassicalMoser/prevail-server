import type { PartialCard } from '@infrastructure/database/db-types';
import { isJsonObject } from '@infrastructure/database/is-json-object';

/**
 * Whether a parsed definition column holds the fields a command card is read
 * from.
 *
 * `commandCardVersionMapperToDomain` spreads the definition into a card, so a
 * field missing here would be missing from every card an army builder or a
 * game loads. This checks that each field is there and of the right kind. It
 * does not run `commandCardSchema`: a version stored under older rules must
 * still read, so an army holding it loads and can be repaired; legality is
 * checked when a game is created.
 *
 * @param value - The parsed definition column.
 * @returns True when every definition field is present and of the right kind.
 */
const isStoredCommandCardDefinition = (
  value: unknown,
): value is PartialCard => {
  if (!isJsonObject(value)) {
    return false;
  }
  // Numbers a card is sorted and costed by.
  const numbersPresent =
    typeof value.initiative === 'number' && typeof value.cost === 'number';
  // The discard modifiers are a list.
  const modifiersPresent = Array.isArray(value.modifiers);
  // The command, round effect and unit support are each one nested object.
  const partsPresent =
    isJsonObject(value.command) &&
    isJsonObject(value.roundEffect) &&
    isJsonObject(value.unitSupport);
  const isDefinition = numbersPresent && modifiersPresent && partsPresent;
  return isDefinition;
};

export { isStoredCommandCardDefinition };
