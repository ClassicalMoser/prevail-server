import type { CommandCard } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports/data-error-signature-port';
import type { CatalogCardListItem } from './catalog-card-list-item';

/** The latest version of a command card and whether it is certified for the
 * latest rules version. Keyed on the stable command card (entity) id. */
interface CommandCardCertificationStatus {
  card: CommandCard;
  certified: boolean;
  /** The stored version `card` was read from; certification stamps this one. */
  versionId: string;
}

/** Persistence for command-card versions; ids are stable across versions. */
interface CommandCardStorage {
  getCurrentCommandCards: () => Promise<DataErrorSignature<CommandCard[]>>;
  getAllCommandCards: () => Promise<DataErrorSignature<CatalogCardListItem[]>>;
  getCommandCardById: (id: string) => Promise<DataErrorSignature<CommandCard>>;
  getCommandCardsByIds: (
    ids: string[],
  ) => Promise<DataErrorSignature<CommandCard[]>>;
  createEmptyCommandCard: () => Promise<DataErrorSignature<string>>;
  createCommandCardVersion: (
    card: CommandCard,
  ) => Promise<DataErrorSignature<CommandCard>>;
  deleteCommandCardVersion: (
    card: CommandCard,
  ) => Promise<DataErrorSignature<void>>;
  deleteEmptyCommandCards: () => Promise<DataErrorSignature<void>>;
  getLatestCommandCardCertifications: () => Promise<
    DataErrorSignature<CommandCardCertificationStatus[]>
  >;
  /**
   * Certify these command-card versions, by version id, for the latest rules.
   * The caller names the versions it checked, so a version published while
   * the checks ran is never certified unchecked.
   */
  certifyCommandCardVersions: (
    commandCardVersionIds: string[],
  ) => Promise<DataErrorSignature<void>>;
}

export type { CommandCardStorage, CommandCardCertificationStatus };
