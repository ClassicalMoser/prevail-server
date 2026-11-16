import type { DataErrorSignature, User } from '@ports';
import type { UserDb } from '@infrastructure/database/db-types';
import { userMapperToDomain } from '@infrastructure/database/mappers';
import { getUserByIdQuery } from '@infrastructure/database/queries';
import type { Sql } from '@infrastructure/database/sql-type';
import { notFound } from '../not-found';

/**
 * Load a local user by its own id.
 *
 * @param sql - postgres.js client.
 * @param userId - The local user id.
 * @returns The user, or a 404 'User not found' envelope.
 */
const getUserById = async (
  sql: Sql,
  userId: string,
): Promise<DataErrorSignature<User>> => {
  const rows: UserDb[] = await getUserByIdQuery(sql, userId);
  // `get` insists: an id with no row is a 404, not an empty success.
  if (rows.length === 0) {
    return notFound('User not found');
  }
  const loaded: DataErrorSignature<User> = {
    success: true,
    data: userMapperToDomain(rows[0]),
  };
  return loaded;
};

export { getUserById };
