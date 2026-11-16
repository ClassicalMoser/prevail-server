import type { DataErrorSignature, OwnedArmyWrite, UserStorage } from '@ports';
import type { Sql } from '@infrastructure/database/sql-type';
import { notFound } from '../not-found';
import { voidSuccess } from '../void-success';
import { saveOwnedArmy } from './save-owned-army';
import { unknownArmyCardFailure } from './unknown-army-card-failure';
import type { OwnedArmySave } from './save-owned-army';

// TODO(wrong): the @returns below omits the 400 for a card the catalog does
// not hold; the JSDoc paragraph on unknown cards describes it.
// TODO(wrong): the JSDoc's first paragraph says the lookup is the one create
// uses. It no longer is: create makes a user on first use, and update reads
// with `getByAuthSub`, as the paragraph after it says.
/**
 * Replace an owned army's name and composition.
 *
 * A subject with no local user has no armies, so the lookup is the same one
 * create uses. An army that is missing, archived, or someone else's is 404.
 *
 * The owner is read with `getByAuthSub`, never created: updating an army is
 * not a first use, and a subject with no local user owns nothing, so that is
 * the same 404 as an army that is not theirs.
 *
 * A card the catalog does not hold is 400, checked before anything is
 * written. That is existence, not legality: an army naming cards that may
 * not be played still saves, so it stays visible and repairable.
 *
 * @param sql - postgres.js client.
 * @param userStorage - Resolves the owner from an auth subject.
 * @param ownerAuthSub - Auth subject of the owner.
 * @param armyId - Army to replace.
 * @param write - New name, units and command cards.
 * @returns An empty success, or a 404 or user-lookup failure envelope.
 */
const updateOwnedArmy = async (
  sql: Sql,
  userStorage: UserStorage,
  ownerAuthSub: string,
  armyId: string,
  write: OwnedArmyWrite,
): Promise<DataErrorSignature<void>> => {
  // The save is keyed by local user id; the ownership check lives in the update query.
  // Read, not ensure: only a subject who already built something has armies,
  // and an update must not sign anyone up as a side effect.
  const user = await userStorage.getByAuthSub(ownerAuthSub);
  // No local user means no armies, worded like an army that is missing or
  // someone else's, so the answer does not say whether the subject exists.
  if (!user.success && user.status === 404) {
    return notFound('Army not found');
  }
  // Any other failure is the user read's own, and its status stands.
  if (!user.success) {
    return user;
  }
  // Before the transaction: a list naming a card that does not exist would
  // otherwise fail the join insert's foreign key, and answer 500.
  const unknownCard = await unknownArmyCardFailure(sql, write);
  if (unknownCard !== undefined) {
    return unknownCard;
  }
  const save: OwnedArmySave = { userId: user.data.userId, armyId, write };
  const wrote = await saveOwnedArmy(sql, save);
  if (!wrote) {
    return notFound('Army not found');
  }
  return voidSuccess();
};

export { updateOwnedArmy };
