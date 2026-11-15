import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Of the named command cards, the ids whose newest version is not certified for
 * the latest rules version.
 *
 * Game creation asks this so a game never starts with a command card nobody has
 * checked against the rules it runs. Only the newest version counts, because
 * an owned army names cards by id and is always played with the newest
 * version. With no rules version stored, nothing is certified, so every named
 * card comes back.
 *
 * @param sql - postgres.js client.
 * @param commandCardIds - Command card ids an army holds.
 * @returns One row per named card that may not be played yet.
 */
const getUnplayableCommandCardIdsQuery = async (
  sql: Sql,
  commandCardIds: string[],
): Promise<{ command_card_id: string }[]> =>
  // `latest_cards` is the newest version per card, as the army is hydrated;
  // NOT EXISTS keeps the ones with no certification row for the newest rules.
  await sql`WITH latest_rules AS (
    SELECT rules_version_id
    FROM rules_versions
    ORDER BY version_major DESC, version_minor DESC, version_patch DESC
    LIMIT 1
  ),
  latest_cards AS (
    SELECT DISTINCT ON (command_card_id) command_card_id, command_card_version_id
    FROM command_card_versions
    WHERE command_card_id = ANY(${commandCardIds})
    ORDER BY
      command_card_id,
      version_major DESC,
      version_minor DESC,
      version_patch DESC
  )
  SELECT latest_cards.command_card_id
  FROM latest_cards
  WHERE NOT EXISTS (
    SELECT 1
    FROM command_card_certifications ccc
    JOIN latest_rules lr ON lr.rules_version_id = ccc.rules_version_id
    WHERE ccc.command_card_version_id = latest_cards.command_card_version_id
  )`;

export { getUnplayableCommandCardIdsQuery };
