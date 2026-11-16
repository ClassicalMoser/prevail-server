import type { ErrorSignature, OwnedArmyWrite } from '@ports';
import {
  getExistingCommandCardIdsQuery,
  getExistingUnitCardIdsQuery,
} from '@infrastructure/database/queries';
import type { Sql } from '@infrastructure/database/sql-type';

/**
 * A 400 naming the first card in an army write that the catalog does not hold.
 *
 * An army names its cards by id, and the join rows reference the card tables.
 * Without this check, a list naming a card that was never reserved fails that
 * reference inside the insert and answers 500, as if the server broke. The
 * army builder sent the wrong id, so the answer is 400 naming the card, the
 * way game creation names a card that may not be played.
 *
 * This checks existence only. It is not a legality check: a card whose newest
 * version is uncertified, or that a rules update made illegal, still exists,
 * so the army still saves and stays repairable. Playability is checked when a
 * game is created.
 *
 * @param sql - postgres.js client.
 * @param write - The units and command cards about to be saved.
 * @returns A 400 naming the first unknown card, units first, or undefined.
 */
const unknownArmyCardFailure = async (
  sql: Sql,
  write: Pick<OwnedArmyWrite, 'units' | 'commandCards'>,
): Promise<ErrorSignature | undefined> => {
  const unitTypes = write.units.map((unit) => unit.unitType);
  // An empty list has nothing to look up; skipping it saves a round trip.
  const unitRows =
    unitTypes.length === 0
      ? []
      : await getExistingUnitCardIdsQuery(
          sql,
          unitTypes.map((unitType) => unitType.id),
        );
  const commandRows =
    write.commandCards.length === 0
      ? []
      : await getExistingCommandCardIdsQuery(
          sql,
          write.commandCards.map((card) => card.id),
        );
  const knownUnitIds = new Set(unitRows.map((row) => row.unit_card_id));
  const knownCommandIds = new Set(
    commandRows.map((row) => row.command_card_id),
  );

  // Name the card by the name the army builder shows, so the player knows
  // which entry to remove.
  const unknownUnit = unitTypes.find(
    (unitType) => !knownUnitIds.has(unitType.id),
  );
  if (unknownUnit !== undefined) {
    const failure: ErrorSignature = {
      message: `Unit card not found: ${unknownUnit.name}`,
      status: 400,
      success: false,
    };
    return failure;
  }
  const unknownCommand = write.commandCards.find(
    (card) => !knownCommandIds.has(card.id),
  );
  if (unknownCommand !== undefined) {
    const failure: ErrorSignature = {
      message: `Command card not found: ${unknownCommand.name}`,
      status: 400,
      success: false,
    };
    return failure;
  }
  return undefined;
};

export { unknownArmyCardFailure };
