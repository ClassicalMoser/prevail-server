import type {
  AssetStorage,
  LoggerPort,
  UnitCardRendererPort,
  UnitCardStorage,
} from '@ports';

/** The ports the unit-card use cases run on. */
interface UnitCardUseCasesDeps {
  unitCardStorage: UnitCardStorage;
  unitCardRenderer: UnitCardRendererPort;
  assetStorage: AssetStorage;
  /**
   * The operator's log. Publishing reports here a rollback that failed, which
   * leaves an unprintable version in the catalog for someone to delete.
   */
  logger: LoggerPort;
}

export type { UnitCardUseCasesDeps };
