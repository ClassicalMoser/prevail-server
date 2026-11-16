import { recordedSql } from '@testing';
import { getUserByAuthSub } from './get-user-by-auth-sub';

describe('getUserByAuthSub function', () => {
  it(
    'returns 404 when getByAuthSub finds no row',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The tag answers with no rows: this auth subject has never signed in.
      const recorded = recordedSql([]);

      const result = await getUserByAuthSub(recorded.sql, 'auth0|missing');

      // An unknown subject is a 404 'User not found' rather than an empty
      // success.
      expect(result).toStrictEqual({
        message: 'User not found',
        status: 404,
        success: false,
      });
    },
  );
});
