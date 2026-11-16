import type { DataErrorSignature, User } from '@ports';
import type { UserDb } from '@infrastructure/database/db-types';
import { userMapperToDomain } from '@infrastructure/database/mappers';
import { getUserByAuthSubQuery } from '@infrastructure/database/queries';
import type { Sql } from '@infrastructure/database/sql-type';
import { notFound } from '../not-found';

/**
 * Load the local user an Auth0 subject maps to, without creating one.
 *
 * A subject gets a local user only once it builds something, so a flow that
 * reads or changes what a subject already owns asks this, and a subject that
 * never signed in is a 404.
 *
 * @param sql - postgres.js client.
 * @param authSub - The Auth0 subject.
 * @returns The user, or a 404 'User not found' envelope.
 */
const getUserByAuthSub = async (
  sql: Sql,
  authSub: string,
): Promise<DataErrorSignature<User>> => {
  const rows: UserDb[] = await getUserByAuthSubQuery(sql, authSub);
  // `get` insists: a subject with no row is a 404, not an empty success.
  if (rows.length === 0) {
    return notFound('User not found');
  }
  const loaded: DataErrorSignature<User> = {
    success: true,
    data: userMapperToDomain(rows[0]),
  };
  return loaded;
};

export { getUserByAuthSub };
