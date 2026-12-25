import type {
  Army,
  CommandCard,
  UnitType,
} from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature, OwnedArmyStorage } from '@ports';

/** Stable white-side army id for game-session fixtures. */
const whiteArmyId = '550e8400-e29b-41d4-a716-446655440001';
/** Stable black-side army id for game-session fixtures. */
const blackArmyId = '550e8400-e29b-41d4-a716-446655440002';

/** Empty composition. Enough for create and seat-auth cases. */
const army = (id: string): Army => ({
  commandCards: [],
  id,
  name: 'Test Army',
  units: [],
});

/** One legal unit type. Overrides let a test change only the stat it cares about. */
const unitType = (overrides: Partial<UnitType> = {}): UnitType => ({
  cost: 10,
  id: '11111111-1111-4111-8111-111111111111',
  imageUrl: 'https://example.com/unit.png',
  limit: 8,
  morale: 2,
  name: 'Test Unit',
  stats: {
    attack: 1,
    flexibility: 1,
    range: 0,
    retreat: 1,
    reverse: 0,
    rout: 1,
    speed: 1,
  },
  traits: ['formation'],
  version: '1.0.0',
  ...overrides,
});

/** One legal command card of a given initiative. The index only makes ids unique. */
const commandCard = (
  initiative: 1 | 2 | 3 | 4,
  index: number,
): CommandCard => ({
  command: {
    modifiers: [],
    number: 1,
    restrictions: {
      inspirationRangeRestriction: 1,
      restrictionType: 'none',
    },
    size: 'units',
    type: 'movement',
  },
  id: `22222222-2222-4222-8222-2222222222${String(index).padStart(2, '0')}`,
  initiative,
  modifiers: ['attack'],
  name: `Card ${initiative}-${index}`,
  roundEffect: {
    modifiers: [{ type: 'attack', value: 1 }],
    restrictions: {
      inspirationRangeRestriction: 1,
      restrictionType: 'none',
    },
  },
  cost: 10,
  unitSupport: { count: 1, supportType: 'generic' },
  version: '1.0.0',
});

/** The same number of cards at each of the four initiatives, as army rules count them. */
const commandSet = (perInitiative: number): CommandCard[] =>
  ([1, 2, 3, 4] as const).flatMap((initiative) =>
    Array.from({ length: perInitiative }, (_, copy) =>
      commandCard(initiative, initiative * 10 + copy),
    ),
  );

/**
 * Mini-mode-legal army.
 *
 * Setup and snapshot tests need reserved units and a full command-card set.
 * Four units of Morale 5 make the total of exactly 20 a mini army requires.
 * Create-only tests use {@link army}.
 */
const miniArmy = (id: string): Army => ({
  commandCards: commandSet(2),
  id,
  name: 'Test Army',
  units: [{ count: 4, unitType: unitType({ cost: 10, morale: 5 }) }],
});

/**
 * Standard-mode-legal army.
 *
 * Three cards per initiative and a total Morale of exactly 32, which the
 * rules require of a standard army: no unit may carry more than 5, and eight
 * is the most of a unit this fixture's limit allows, so eight of Morale 4.
 * Cost stays under the standard cap.
 */
const standardArmy = (id: string): Army => ({
  commandCards: commandSet(3),
  id,
  name: 'Test Army',
  units: [{ count: 8, unitType: unitType({ cost: 10, morale: 4 }) }],
});

/** In-memory owned-army port that returns the armies this test registered. */
const ownedArmyStorage = (armies: Record<string, Army>): OwnedArmyStorage => ({
  archiveOwnedArmy: async (): Promise<DataErrorSignature<void>> => ({
    data: undefined,
    success: true,
  }),
  createOwnedArmy: async (): Promise<DataErrorSignature<string>> => ({
    data: whiteArmyId,
    success: true,
  }),
  getOwnedArmies: async (): Promise<DataErrorSignature<Army[]>> => ({
    data: Object.values(armies),
    success: true,
  }),
  getOwnedArmyById: async (
    _sub: string,
    id: string,
  ): Promise<DataErrorSignature<Army>> => {
    const found = armies[id];
    // An id this test never registered answers 404, as storage does for a missing army.
    if (found === undefined) {
      return { message: 'Not found', status: 404, success: false };
    }
    return { data: found, success: true };
  },
  updateOwnedArmy: async (): Promise<DataErrorSignature<void>> => ({
    data: undefined,
    success: true,
  }),
  // Every card is playable unless a test overrides this method.
  getUnplayableCardIds: async (): Promise<DataErrorSignature<string[]>> => ({
    data: [],
    success: true,
  }),
});

export {
  army,
  blackArmyId,
  miniArmy,
  ownedArmyStorage,
  standardArmy,
  whiteArmyId,
};
