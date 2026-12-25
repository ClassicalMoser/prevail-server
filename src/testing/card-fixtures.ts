import type { CommandCard } from '@classicalmoser/prevail-rules/domain';
import {
  tempCommandCards,
  tempUnits,
} from '@classicalmoser/prevail-rules/sampleValues';

/**
 * A command card that names unit types, in its command's restriction and in
 * its unit support alike.
 *
 * Printing resolves unit names, so a test that previews, stores or certifies a
 * card needs one that actually names units. The sample catalog holds the
 * roster's generic and trait cards and no unit card yet, so this is the first
 * sample card made to command and to hold the first sample unit type, under
 * an id of its own.
 */
const commandCardNamingUnits: CommandCard = {
  ...tempCommandCards[0],
  command: {
    ...tempCommandCards[0].command,
    restrictions: {
      inspirationRangeRestriction:
        tempCommandCards[0].command.restrictions.inspirationRangeRestriction,
      restrictionType: 'unitType',
      unitRestrictions: [tempUnits[0].id],
    },
  },
  id: '00000000-0000-4000-8000-0000000000c1',
  unitSupport: {
    count: 2,
    supportType: 'unitType',
    unitTypeId: tempUnits[0].id,
  },
};

/**
 * A command card whose command is restricted by trait and whose round effect
 * names unit types: the two kinds of restriction on one card.
 *
 * The sample catalog lists its 24 generic cards first, so index 24 is its
 * first trait card. Its round effect is given to the first two sample unit
 * types, under an id of its own.
 */
const traitCommandCardWithUnitRoundEffect: CommandCard = {
  ...tempCommandCards[24],
  id: '00000000-0000-4000-8000-0000000000c2',
  roundEffect: {
    ...tempCommandCards[24].roundEffect,
    restrictions: {
      inspirationRangeRestriction:
        tempCommandCards[24].roundEffect.restrictions
          .inspirationRangeRestriction,
      restrictionType: 'unitType',
      unitRestrictions: [tempUnits[0].id, tempUnits[1].id],
    },
  },
};

/**
 * A second valid command card, distinct from {@link commandCardNamingUnits}.
 *
 * Sample cards at indices 4 and 5 have `unitSupport.count >= 1`, which the
 * domain schema requires; most of the others do not, so index 5 is chosen to
 * pass certification's schema check.
 */
const otherValidCommandCard: CommandCard = tempCommandCards[5];

/**
 * One card with its certified flag, as storage reports certification status.
 *
 * @param card - A command card or a unit type.
 * @param certified - Whether its latest version is certified.
 * @param versionId - The stored version the card was read from; certification stamps it.
 * @returns The status entry a certification read answers with.
 */
const certificationStatus = <TCard>(
  card: TCard,
  certified: boolean,
  versionId: string,
): { card: TCard; certified: boolean; versionId: string } => ({
  card,
  certified,
  versionId,
});

export {
  certificationStatus,
  commandCardNamingUnits,
  otherValidCommandCard,
  traitCommandCardWithUnitRoundEffect,
};
