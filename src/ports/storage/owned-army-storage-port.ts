import type { Army } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports/data-error-signature-port';

/** Write model for updating an owned army, including display name. */
interface OwnedArmyWrite {
  armyName: string;
  units: Army['units'];
  commandCards: Army['commandCards'];
}

/** The card ids an army names, split by catalog, since each catalog certifies apart. */
interface ArmyCardIds {
  unitCardIds: string[];
  commandCardIds: string[];
}

/**
 * Persistence for player-owned armies.
 *
 * Armies are scoped to an owner auth subject. Soft-archive hides an army
 * without deleting composition history. Storage assigns the army id on create.
 */
interface OwnedArmyStorage {
  getOwnedArmies: (ownerAuthSub: string) => Promise<DataErrorSignature<Army[]>>;
  getOwnedArmyById: (
    ownerAuthSub: string,
    armyId: string,
  ) => Promise<DataErrorSignature<Army>>;
  createOwnedArmy: (
    ownerAuthSub: string,
    armyName: string,
  ) => Promise<DataErrorSignature<string>>;
  updateOwnedArmy: (
    ownerAuthSub: string,
    armyId: string,
    write: OwnedArmyWrite,
  ) => Promise<DataErrorSignature<void>>;
  archiveOwnedArmy: (
    ownerAuthSub: string,
    armyId: string,
  ) => Promise<DataErrorSignature<void>>;
  /**
   * Of the given unit and command card ids, the ones that may not be played
   * yet: the card's newest version is not certified for the latest rules
   * version. An army may be saved and loaded holding such a card, so the list
   * can be repaired after a card update; it is only refused when a game is
   * created from it. Asked here because game creation reads armies through
   * this port.
   */
  getUnplayableCardIds: (
    cardIds: ArmyCardIds,
  ) => Promise<DataErrorSignature<string[]>>;
}

export type { ArmyCardIds, OwnedArmyStorage, OwnedArmyWrite };
