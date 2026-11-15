import type { UnitType } from '@classicalmoser/prevail-rules/domain';
import type { DataErrorSignature } from '@ports/data-error-signature-port';
import type { CatalogCardListItem } from './catalog-card-list-item';

/** The latest version of a unit card and whether it is certified for the
 * latest rules version. Keyed on the stable unit card (entity) id. */
interface UnitCardCertificationStatus {
  card: UnitType;
  certified: boolean;
  /** The stored version `card` was read from; certification stamps this one. */
  versionId: string;
}

/** Persistence for unit-card versions; ids are stable across versions. */
interface UnitCardStorage {
  getCurrentUnitCards: () => Promise<DataErrorSignature<UnitType[]>>;
  getAllUnitCards: () => Promise<DataErrorSignature<CatalogCardListItem[]>>;
  getUnitCardById: (id: string) => Promise<DataErrorSignature<UnitType>>;
  getUnitCardsByIds: (ids: string[]) => Promise<DataErrorSignature<UnitType[]>>;
  createEmptyUnitCard: () => Promise<DataErrorSignature<string>>;
  createUnitCardVersion: (
    unitType: UnitType,
  ) => Promise<DataErrorSignature<UnitType>>;
  deleteUnitCardVersion: (
    unitType: UnitType,
  ) => Promise<DataErrorSignature<void>>;
  deleteEmptyUnitCards: () => Promise<DataErrorSignature<void>>;
  getLatestUnitCardCertifications: () => Promise<
    DataErrorSignature<UnitCardCertificationStatus[]>
  >;
  /**
   * Certify these unit-card versions, by version id, for the latest rules.
   * The caller names the versions it checked, so a version published while
   * the checks ran is never certified unchecked.
   */
  certifyUnitCardVersions: (
    unitCardVersionIds: string[],
  ) => Promise<DataErrorSignature<void>>;
}

export type { UnitCardStorage, UnitCardCertificationStatus };
