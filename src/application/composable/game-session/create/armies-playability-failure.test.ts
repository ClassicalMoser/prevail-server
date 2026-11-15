import type { DataErrorSignature, OwnedArmyStorage } from '@ports';
import {
  army,
  blackArmyId,
  gameSessionStore,
  miniArmy,
  ownedArmyStorage,
  whiteArmyId,
} from '@testing';
import { armiesPlayabilityFailure } from './armies-playability-failure';

/** An owned-army port whose playability read answers `answer`. */
const storageAnswering = (
  answer: DataErrorSignature<string[]>,
): OwnedArmyStorage => ({
  ...ownedArmyStorage({}),
  getUnplayableCardIds: vi
    .fn<OwnedArmyStorage['getUnplayableCardIds']>()
    .mockResolvedValue(answer),
});

describe('armiesPlayabilityFailure function', () => {
  it(
    'returns undefined when storage names no unplayable card',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Every card in both armies is certified for the current rules.
      const store = gameSessionStore({
        ownedArmyStorage: storageAnswering({ data: [], success: true }),
      });

      await expect(
        armiesPlayabilityFailure(
          store,
          miniArmy(whiteArmyId),
          miniArmy(blackArmyId),
        ),
      ).resolves.toBeUndefined();
    },
  );

  it(
    "names the white army and the unit card's name when a white unit is not playable",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The mini fixture's one unit type is uncertified; it sits in white's army only.
      const store = gameSessionStore({
        ownedArmyStorage: storageAnswering({
          data: ['11111111-1111-4111-8111-111111111111'],
          success: true,
        }),
      });

      await expect(
        armiesPlayabilityFailure(
          store,
          miniArmy(whiteArmyId),
          army(blackArmyId),
        ),
      ).resolves.toStrictEqual({
        message: 'White army: Test Unit is not playable yet',
        status: 400,
        success: false,
      });
    },
  );

  it(
    "names the black army and the command card's name when a black command card is not playable",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The first initiative-1 card of the mini fixture is uncertified; white is empty.
      const store = gameSessionStore({
        ownedArmyStorage: storageAnswering({
          data: ['22222222-2222-4222-8222-222222222210'],
          success: true,
        }),
      });

      await expect(
        armiesPlayabilityFailure(
          store,
          army(whiteArmyId),
          miniArmy(blackArmyId),
        ),
      ).resolves.toStrictEqual({
        message: 'Black army: Card 1-10 is not playable yet',
        status: 400,
        success: false,
      });
    },
  );

  it(
    'passes a storage failure through unchanged',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The playability read itself failed; the creator cannot fix that.
      const store = gameSessionStore({
        ownedArmyStorage: storageAnswering({
          message: 'Failed to check card certifications',
          status: 500,
          success: false,
        }),
      });

      await expect(
        armiesPlayabilityFailure(
          store,
          miniArmy(whiteArmyId),
          miniArmy(blackArmyId),
        ),
      ).resolves.toStrictEqual({
        message: 'Failed to check card certifications',
        status: 500,
        success: false,
      });
    },
  );

  it(
    'asks storage about every unit and command card id in both armies',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // White holds the mini fixture; black is empty, so only white's ids are asked about.
      const storage = storageAnswering({ data: [], success: true });
      const store = gameSessionStore({ ownedArmyStorage: storage });

      await armiesPlayabilityFailure(
        store,
        miniArmy(whiteArmyId),
        army(blackArmyId),
      );

      expect(storage.getUnplayableCardIds).toHaveBeenCalledWith({
        commandCardIds: [
          '22222222-2222-4222-8222-222222222210',
          '22222222-2222-4222-8222-222222222211',
          '22222222-2222-4222-8222-222222222220',
          '22222222-2222-4222-8222-222222222221',
          '22222222-2222-4222-8222-222222222230',
          '22222222-2222-4222-8222-222222222231',
          '22222222-2222-4222-8222-222222222240',
          '22222222-2222-4222-8222-222222222241',
        ],
        unitCardIds: ['11111111-1111-4111-8111-111111111111'],
      });
    },
  );
});
