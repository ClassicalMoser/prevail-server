/**
 * Tagged SQL for command-card rows. Each function returns rows only.
 * Mapping into domain cards happens in `mappers/`.
 */

import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Tagged SQL for command-card rows. Each function returns rows only.
 * Mapping into domain cards happens in `mappers/`.
 */

// Certify the newest version of each named card against one rules version.
// TODO(wrong): no DISTINCT ON any more; see the comment below.
// DISTINCT ON picks the highest version per card, because the version an author
// just published is the one to certify. ON CONFLICT DO NOTHING makes
// re-certifying idempotent.
// The caller now names the version ids it checked, so the statement certifies
// exactly those and no longer picks the newest version itself: a version
// published while the checks ran would otherwise be certified unchecked.
const insertCommandCardCertificationsQuery = async (
  sql: Sql,
  commandCardVersionIds: string[],
  rulesVersionId: string,
): Promise<void> => {
  // One row per version id; unnest turns the bound array into rows.
  await sql`INSERT INTO command_card_certifications (
      command_card_version_id,
      rules_version_id
    )
    SELECT version_id, ${rulesVersionId}
    FROM unnest(${commandCardVersionIds}::uuid[]) AS version_id
    ON CONFLICT DO NOTHING`;
};

export { insertCommandCardCertificationsQuery };
