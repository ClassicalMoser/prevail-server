import type { DataErrorSignature, User } from '@ports';
import type { UserDb } from '@infrastructure/database/db-types';
import { userMapperToDomain } from '@infrastructure/database/mappers';
import {
  createUserByAuthSubQuery,
  getUserByAuthSubQuery,
} from '@infrastructure/database/queries';
import type { Sql } from '@infrastructure/database/sql-type';

/**
 * Insert a user for a subject, or read the one a concurrent request inserted.
 *
 * @param sql - postgres.js client.
 * @param authSub - The Auth0 subject seen for the first time.
 * @returns The created or raced user row.
 */
const insertOrReadRacedUser = async (
  sql: Sql,
  authSub: string,
): Promise<UserDb> => {
  try {
    // First sight of this subject: give the player a local user to own armies.
    const created: UserDb[] = await createUserByAuthSubQuery(sql, authSub);
    return created[0];
  } catch (insertError) {
    // Concurrent first-login race: another request inserted the same sub.
    const raced: UserDb[] = await getUserByAuthSubQuery(sql, authSub);
    if (raced.length > 0) {
      return raced[0];
    }
    throw insertError;
  }
};

/**
 * Resolve the local user for an Auth0 subject, creating one when none exists.
 *
 * Inserts when missing, then re-reads if a concurrent insert won the race, so
 * two requests with the same Auth0 subject still share one user id.
 *
 * @param sql - postgres.js client.
 * @param authSub - The Auth0 subject.
 * @returns The existing or new user.
 */
const ensureUserByAuthSub = async (
  sql: Sql,
  authSub: string,
): Promise<DataErrorSignature<User>> => {
  // Read first: most requests are from a returning player, so avoid the insert.
  const existing: UserDb[] = await getUserByAuthSubQuery(sql, authSub);
  const row =
    existing.length > 0
      ? existing[0]
      : await insertOrReadRacedUser(sql, authSub);
  const ensured: DataErrorSignature<User> = {
    success: true,
    data: userMapperToDomain(row),
  };
  return ensured;
};

export { ensureUserByAuthSub };
