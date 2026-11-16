import type { LoggerPort, UserStorage } from '@ports';
import type { Sql } from '@infrastructure/database/sql-type';
import { storageOp } from '../storage-op';
import { ensureUserByAuthSub } from './ensure-user-by-auth-sub';
import { getUserByAuthSub } from './get-user-by-auth-sub';
import { getUserById } from './get-user-by-id';

/**
 * Postgres adapter for local users.
 *
 * `get` methods return 404 when the row is absent. `ensureByAuthSub` inserts
 * when missing, then re-reads if a concurrent insert won the race, so two
 * requests with the same Auth0 subject still share one user id.
 *
 * Each operation is its own function; this only hands each its connection and
 * wraps it in `storageOp`, so a thrown driver error becomes a 500 envelope
 * and is logged once, here.
 *
 * @param logger - Where unexpected database failures are recorded.
 * @param sql - postgres.js client.
 * @returns The {@link UserStorage} port.
 */
const createUserStorage = (logger: LoggerPort, sql: Sql): UserStorage => ({
  getByUserId: (userId) =>
    storageOp({
      logger,
      context: 'getting user by id from database',
      message: 'Failed to get user from database',
      run: () => getUserById(sql, userId),
    }),

  getByAuthSub: (authSub) =>
    storageOp({
      logger,
      context: 'getting user by auth sub from database',
      message: 'Failed to get user from database',
      run: () => getUserByAuthSub(sql, authSub),
    }),

  ensureByAuthSub: (authSub) =>
    storageOp({
      logger,
      context: 'ensuring user by auth sub in database',
      message: 'Failed to ensure user in database',
      run: () => ensureUserByAuthSub(sql, authSub),
    }),
});

export { createUserStorage };
