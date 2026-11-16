import { recordedSql } from '@testing';
import type { UserDb } from '@infrastructure/database/db-types';
import { getUserById } from './get-user-by-id';

// The row as postgres returns it, in snake_case columns; the adapter maps it to
// the domain user.
const userRow: UserDb = {
  user_auth_sub: 'auth0|owner',
  user_id: 'user-1',
};

describe('getUserById function', () => {
  it(
    'returns the mapped user when getByUserId finds a row',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The recorded tag answers the lookup with this one user row.
      const recorded = recordedSql([userRow]);

      const result = await getUserById(recorded.sql, 'user-1');

      // The mapped user uses camelCase fields; the row's column names do not
      // leak out.
      expect(result).toStrictEqual({
        data: { authSub: 'auth0|owner', userId: 'user-1' },
        success: true,
      });
      // The lookup was keyed by the user id this test asked for.
      expect(recorded.calls[0]?.values).toStrictEqual(['user-1']);
    },
  );
});
