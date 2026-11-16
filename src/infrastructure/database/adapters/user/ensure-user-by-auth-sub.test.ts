import { recordedSql, rowsForStatement } from '@testing';
import type { UserDb } from '@infrastructure/database/db-types';
import { ensureUserByAuthSub } from './ensure-user-by-auth-sub';

// The row as postgres returns it, in snake_case columns; the adapter maps it to
// the domain user.
const userRow: UserDb = {
  user_auth_sub: 'auth0|owner',
  user_id: 'user-1',
};

describe('ensureUserByAuthSub function', () => {
  it(
    'returns the existing user from ensureByAuthSub without inserting',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The user already exists, so ensureByAuthSub finds the row on its first
      // read.
      const recorded = recordedSql([userRow]);

      const result = await ensureUserByAuthSub(recorded.sql, 'auth0|owner');

      expect(result).toStrictEqual({
        data: { authSub: 'auth0|owner', userId: 'user-1' },
        success: true,
      });
      // Only the read ran: an existing player is never inserted twice.
      expect(recorded.calls).toHaveLength(1);
    },
  );

  it(
    'inserts a user the first time a subject is seen',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The read finds nothing; the insert answers the new row.
      const recorded = recordedSql(
        rowsForStatement('INSERT INTO users', [userRow]),
      );

      const result = await ensureUserByAuthSub(recorded.sql, 'auth0|owner');

      expect(result).toStrictEqual({
        data: { authSub: 'auth0|owner', userId: 'user-1' },
        success: true,
      });
      // A read, then the insert.
      expect(recorded.calls).toHaveLength(2);
    },
  );
});
