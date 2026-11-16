import type {
  AssetStorage,
  CommandCardRendererPort,
  CommandCardStorage,
  LoggerPort,
  UnitCardStorage,
} from '@ports';

/**
 * The ports the command-card use cases run on.
 *
 * Unit-card storage is here because a command card can name unit types, and
 * printing one needs their names.
 */
interface CommandCardUseCasesDeps {
  commandCardStorage: CommandCardStorage;
  unitCardStorage: UnitCardStorage;
  commandCardRenderer: CommandCardRendererPort;
  assetStorage: AssetStorage;
  /**
   * The operator's log. Publishing reports here a rollback that failed, which
   * leaves an unprintable version in the catalog for someone to delete.
   */
  logger: LoggerPort;
}

export type { CommandCardUseCasesDeps };
