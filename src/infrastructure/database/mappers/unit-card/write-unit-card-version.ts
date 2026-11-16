import type { UnitType } from '@classicalmoser/prevail-rules/domain';
import { unitTypeSchema } from '@classicalmoser/prevail-rules/domain';
import type { WriteUnitCardVersionDb } from '@infrastructure/database/db-types';
import { parseVersionTriple } from '../version/parse-version-triple';

/**
 * Split a domain unit type into columns plus a JSON definition.
 *
 * The definition holds the rules payload. Identity, name, artwork, and the
 * version triple are columns.
 *
 * `unitTypeSchema.parse` rejects a unit type the domain would not accept, so
 * a bad write fails before it is inserted, as it does for a command card in
 * `writeCommandCardVersionMapper`.
 *
 * @param unitType - Domain unit type to persist as a new version.
 * @returns The row shape the insert query expects.
 */
const writeUnitCardVersionMapper = (
  unitType: UnitType,
): WriteUnitCardVersionDb => {
  // Authors publish through here, so reject a unit the rules would not accept
  // before it becomes a version that armies and games load. That includes a
  // version that is not major.minor.patch, which the triple below would read
  // as NaN.
  const validatedUnit = unitTypeSchema.parse(unitType);
  const versionTriple = parseVersionTriple(validatedUnit.version);
  const definition = {
    traits: validatedUnit.traits,
    stats: validatedUnit.stats,
    cost: validatedUnit.cost,
    limit: validatedUnit.limit,
    morale: validatedUnit.morale,
  };
  const unitWrite: WriteUnitCardVersionDb = {
    unit_card_id: validatedUnit.id,
    unit_card_artwork_url: validatedUnit.imageUrl,
    unit_card_name: validatedUnit.name,
    unit_card_definition: JSON.stringify(definition),
    version_major: versionTriple.major,
    version_minor: versionTriple.minor,
    version_patch: versionTriple.patch,
  };
  return unitWrite;
};

export { writeUnitCardVersionMapper };
