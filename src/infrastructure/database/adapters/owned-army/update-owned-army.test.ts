import type { UserStorage } from '@ports';
import {
  recordedSql,
  recordedTransactionSql,
  rowsForStatement,
  tempUnits,
} from '@testing';
import { updateOwnedArmy } from './update-owned-army';

// A user storage method that must not be called by this use.
const unused = async (): Promise<never> => {
  throw new Error('not used by updateOwnedArmy');
};

const users: UserStorage = {
  // The user lookup resolves the auth subject to user-1, the owner the rename
  // is scoped to.
  ensureByAuthSub: async () => ({
    data: { authSub: 'auth0|a', userId: 'user-1' },
    success: true,
  }),
  getByAuthSub: unused,
  getByUserId: unused,
};

// A replacement army with a new name and an empty composition.
const write = { armyName: 'Renamed', commandCards: [], units: [] };

describe('updateOwnedArmy function', () => {
  it(
    "succeeds when the owner's live army was replaced",
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A transaction recorder stands in for postgres; its first statement (the
      // rename) returns a row, so a live army matched.
      const recorded = recordedTransactionSql([{ army_id: 'army-1' }]);

      await expect(
        updateOwnedArmy(recorded.sql, users, 'auth0|a', 'army-1', write),
      ).resolves.toStrictEqual({ data: undefined, success: true });
    },
  );

  it(
    'answers 404 and writes no join rows when no live army matched',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The rename matches no live army.
      const recorded = recordedTransactionSql([]);

      await expect(
        updateOwnedArmy(recorded.sql, users, 'auth0|a', 'army-1', write),
      ).resolves.toMatchObject({ status: 404, success: false });
      // Only the rename ran: a missing army must not have its join rows cleared
      // or rewritten.
      expect(recorded.calls).toHaveLength(1);
    },
  );

  it(
    'answers 400 naming a unit card the catalog does not hold, and writes nothing',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Only the rename matches the army; the catalog lookup answers no row,
      // so the card is unknown.
      const recorded = recordedSql(
        rowsForStatement('UPDATE armies', [{ army_id: 'army-1' }]),
      );
      // The same recording tag serves the transaction, so every statement is
      // recorded in one list.
      const sql = Object.assign(recorded.sql, {
        begin: async (run: (tx: typeof recorded.sql) => Promise<unknown>) =>
          await run(recorded.sql),
      });
      // An army naming a unit whose id is not in the catalog.
      const unknownUnit = { ...tempUnits[0], name: 'Ghost Archers' };
      const withUnknownUnit = {
        armyName: 'Renamed',
        commandCards: [],
        units: [{ unitType: unknownUnit, count: 1 }],
      };

      const result = await updateOwnedArmy(
        sql,
        users,
        'auth0|a',
        'army-1',
        withUnknownUnit,
      );

      // A body naming a card that does not exist is the client's mistake,
      // not a database fault.
      expect(result).toStrictEqual({
        message: 'Unit card not found: Ghost Archers',
        status: 400,
        success: false,
      });
      // Only the catalog lookup ran: the army is neither renamed nor cleared.
      expect(recorded.calls).toHaveLength(1);
    },
  );

  it(
    'answers 404 for a subject with no local user, and creates none',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // This subject has never built an army, so it has no local user; the
      // lookup that would create one must not run.
      const ensureByAuthSub = vi.fn<UserStorage['ensureByAuthSub']>();
      const strangers: UserStorage = {
        ensureByAuthSub,
        getByAuthSub: async () => ({
          message: 'User not found',
          status: 404,
          success: false,
        }),
        getByUserId: unused,
      };
      const recorded = recordedTransactionSql([{ army_id: 'army-1' }]);

      const result = await updateOwnedArmy(
        recorded.sql,
        strangers,
        'auth0|stranger',
        'army-1',
        write,
      );

      // No user means no armies: the same 404 as an army that is not theirs.
      expect(result).toStrictEqual({
        message: 'Army not found',
        status: 404,
        success: false,
      });
      // Updating someone's army never signs them up.
      expect(ensureByAuthSub).not.toHaveBeenCalled();
    },
  );
});
