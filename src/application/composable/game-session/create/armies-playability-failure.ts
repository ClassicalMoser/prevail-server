import type { Army } from '@classicalmoser/prevail-rules/domain';
import type { ErrorSignature } from '@ports';
import type { GameSessionStore } from '../session/game-session-store';

/**
 * Reject a pair of armies when any card in either may not be played yet.
 *
 * An owned army names cards by id, and is saved and loaded whatever state its
 * cards are in, so a card update never hides a list or makes it unrepairable.
 * Playing is different: every card's newest version must be certified for the
 * current rules before a game may use it. This is the check that holds that
 * line, run after composition and before anything is saved.
 *
 * White is checked first, then units before command cards, and the first
 * unplayable card is named, worded like a composition failure so the client
 * shows which list to fix.
 *
 * @param store - Live-game memory, which holds the owned-army port.
 * @param whiteArmy - Army that will sit on the white side.
 * @param blackArmy - Army that will sit on the black side.
 * @returns A 400 naming the side and card, the storage failure, or undefined when every card may be played.
 */
const armiesPlayabilityFailure = async (
  store: GameSessionStore,
  whiteArmy: Army,
  blackArmy: Army,
): Promise<ErrorSignature | undefined> => {
  const sides = [
    { army: whiteArmy, label: 'White' },
    { army: blackArmy, label: 'Black' },
  ] as const;

  // One read for both armies: certification is catalog data, not per side.
  const unitCardIds = [
    ...new Set(
      sides.flatMap((side) => side.army.units.map((unit) => unit.unitType.id)),
    ),
  ];
  const commandCardIds = [
    ...new Set(
      sides.flatMap((side) => side.army.commandCards.map((card) => card.id)),
    ),
  ];
  const unplayable = await store.ownedArmyStorage.getUnplayableCardIds({
    commandCardIds,
    unitCardIds,
  });
  // A failed read is not the creator's mistake; its status stands.
  if (!unplayable.success) {
    return unplayable;
  }
  const unplayableIds = new Set(unplayable.data);

  // Name the first unplayable card by its printed name, the way the army
  // builder shows it, so the creator knows which card to swap out.
  for (const side of sides) {
    const cardNames = [
      ...side.army.units.map((unit) => unit.unitType),
      ...side.army.commandCards,
    ]
      .filter((card) => unplayableIds.has(card.id))
      .map((card) => card.name);
    const firstName = cardNames[0];
    if (firstName === undefined) {
      continue;
    }
    const failure: ErrorSignature = {
      message: `${side.label} army: ${firstName} is not playable yet`,
      status: 400,
      success: false,
    };
    return failure;
  }

  return undefined;
};

export { armiesPlayabilityFailure };
