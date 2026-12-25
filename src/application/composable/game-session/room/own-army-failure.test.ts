import type { DataErrorSignature } from '@ports';
import {
  army,
  gameSessionStore,
  miniArmy,
  ownedArmyStorage,
  whiteArmyId,
} from '@testing';
import { ownArmyFailure } from './own-army-failure';

describe('ownArmyFailure function', () => {
  it(
    'passes an army that is legal and playable',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const store = gameSessionStore({
        ownedArmyStorage: ownedArmyStorage({}),
      });

      const failure = await ownArmyFailure(
        store,
        miniArmy(whiteArmyId),
        'mini',
      );

      expect(failure).toBeUndefined();
    },
  );

  it(
    'names a composition fault as the player own, not by side',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // An empty army, which mini does not allow.
      const store = gameSessionStore({
        ownedArmyStorage: ownedArmyStorage({}),
      });

      const failure = await ownArmyFailure(store, army(whiteArmyId), 'mini');

      expect(failure).toMatchObject({ status: 400, success: false });
      expect(failure?.message.startsWith('Your army: ')).toBe(true);
    },
  );

  it(
    'names an unplayable card as the player own',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Storage says the army's unit type is not certified for the current rules.
      const store = gameSessionStore({
        ownedArmyStorage: {
          ...ownedArmyStorage({}),
          getUnplayableCardIds: async (): Promise<
            DataErrorSignature<string[]>
          > => ({
            data: ['11111111-1111-4111-8111-111111111111'],
            success: true,
          }),
        },
      });

      const failure = await ownArmyFailure(
        store,
        miniArmy(whiteArmyId),
        'mini',
      );

      expect(failure).toStrictEqual({
        message: 'Your army: Test Unit is not playable yet',
        status: 400,
        success: false,
      });
    },
  );

  it('passes on a storage failure as it is', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // The playability read itself fails; no side is named in that.
    const store = gameSessionStore({
      ownedArmyStorage: {
        ...ownedArmyStorage({}),
        getUnplayableCardIds: async (): Promise<
          DataErrorSignature<string[]>
        > => ({
          message: 'Storage unavailable',
          status: 500,
          success: false,
        }),
      },
    });

    const failure = await ownArmyFailure(store, miniArmy(whiteArmyId), 'mini');

    expect(failure).toStrictEqual({
      message: 'Storage unavailable',
      status: 500,
      success: false,
    });
  });
});
