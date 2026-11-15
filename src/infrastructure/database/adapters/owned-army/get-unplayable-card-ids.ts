import type { ArmyCardIds, DataErrorSignature } from '@ports';
import {
  getUnplayableCommandCardIdsQuery,
  getUnplayableUnitCardIdsQuery,
} from '@infrastructure/database/queries';
import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Of the card ids an army holds, the ones that may not be played yet.
 *
 * Game creation asks this after loading both armies: a card's newest version
 * must be certified for the latest rules version before a game may use it.
 * Saving and loading an army never asks, so a card update that makes an army
 * unplayable leaves the army visible and repairable.
 *
 * @param sql - postgres.js client.
 * @param cardIds - Unit and command card ids from the armies about to play.
 * @returns The unplayable ids, units first; an empty list when all may be played.
 */
const getUnplayableCardIds = async (
  sql: Sql,
  cardIds: ArmyCardIds,
): Promise<DataErrorSignature<string[]>> => {
  // An empty list has nothing to check, and skipping it saves a round trip
  // per catalog for an empty army.
  const unitRows =
    cardIds.unitCardIds.length === 0
      ? []
      : await getUnplayableUnitCardIdsQuery(sql, cardIds.unitCardIds);
  const commandRows =
    cardIds.commandCardIds.length === 0
      ? []
      : await getUnplayableCommandCardIdsQuery(sql, cardIds.commandCardIds);

  // Card ids are UUIDs from either catalog, so one list answers both.
  const unplayable = [
    ...unitRows.map((row) => row.unit_card_id),
    ...commandRows.map((row) => row.command_card_id),
  ];
  const loaded: DataErrorSignature<string[]> = {
    success: true,
    data: unplayable,
  };
  return loaded;
};

export { getUnplayableCardIds };
