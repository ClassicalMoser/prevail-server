import { recordingLogger } from '@testing';
import type { Sql } from '@infrastructure/database/sql-type';
import { createUserStorage } from './create-user-storage';

/** A statement that throws, as a dropped connection would. */
const lostConnection = async (): Promise<never> => {
  throw new Error('connection lost');
};

describe('createUserStorage function', () => {
  it(
    'turns a thrown driver error into a 500 and logs it',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The recording logger lets the test see that the failure was logged.
      const logger = recordingLogger();
      // Every statement throws, standing for a database outage.
      const sql = lostConnection as unknown as Sql; // template-tag double; Sql also owns the pool
      const storage = createUserStorage(logger, sql);

      await expect(storage.ensureByAuthSub('auth0|a')).resolves.toStrictEqual({
        message: 'Failed to ensure user in database',
        status: 500,
        success: false,
      });
      // The failure is logged once for the operator.
      expect(logger.errors).toHaveLength(1);
    },
  );
});
