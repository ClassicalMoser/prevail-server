import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Of the named command card ids, the ones the catalog holds.
 *
 * Saving an army asks this first, so a list naming a card that was never
 * reserved answers 400 rather than failing the join insert's foreign key with
 * a 500. It checks the card table, not any version: an army names cards by
 * id, whatever their versions, and holding a card says nothing about whether
 * it may be played.
 *
 * @param sql - postgres.js client.
 * @param commandCardIds - Command card ids an army names.
 * @returns One row per named id that exists.
 */
const getExistingCommandCardIdsQuery = async (
  sql: Sql,
  commandCardIds: string[],
): Promise<{ command_card_id: string }[]> =>
  await sql`SELECT command_card_id
    FROM command_cards
    WHERE command_card_id = ANY(${commandCardIds})`;

export { getExistingCommandCardIdsQuery };
