/**
 * Tagged SQL for unit-card rows. Each function returns rows only.
 * Mapping into domain unit types happens in `mappers/`.
 */

import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Tagged SQL for unit-card rows. Each function returns rows only.
 * Mapping into domain unit types happens in `mappers/`.
 */

// Certify the newest version of each named unit card against one rules version.
// TODO(wrong): no DISTINCT ON any more; see the comment below.
// DISTINCT ON picks the highest version per card, because the version an author
// just published is the one to certify. ON CONFLICT DO NOTHING makes
// re-certifying idempotent.
// The caller now names the version ids it checked, so the statement certifies
// exactly those and no longer picks the newest version itself: a version
// published while the checks ran would otherwise be certified unchecked.
const insertUnitCardCertificationsQuery = async (
  sql: Sql,
  unitCardVersionIds: string[],
  rulesVersionId: string,
): Promise<void> => {
  // One row per version id; unnest turns the bound array into rows.
  await sql`INSERT INTO unit_card_certifications (
      unit_card_version_id,
      rules_version_id
    )
    SELECT version_id, ${rulesVersionId}
    FROM unnest(${unitCardVersionIds}::uuid[]) AS version_id
    ON CONFLICT DO NOTHING`;
};

export { insertUnitCardCertificationsQuery };
