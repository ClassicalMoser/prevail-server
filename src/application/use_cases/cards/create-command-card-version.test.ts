import type {
  CommandCardRendererPort,
  CommandCardStorage,
  UnitCardStorage,
} from '@ports';
import type { CommandCardUseCasesDeps } from './command-card-use-cases-deps';
import { createCommandCardVersion } from './create-command-card-version';
import {
  commandCardNamingUnits,
  commandCardStorageDouble,
  namedUnitCardStorage,
  recordingLogger,
  stubAssetStorage,
  stubCommandCardRenderer,
} from '@testing';

const stubRenderer = stubCommandCardRenderer();
const stubAssets = stubAssetStorage();

const deps = (
  overrides: Partial<CommandCardUseCasesDeps> = {},
): CommandCardUseCasesDeps => ({
  commandCardStorage: commandCardStorageDouble(),
  unitCardStorage: namedUnitCardStorage(),
  commandCardRenderer: stubRenderer,
  assetStorage: stubAssets,
  logger: recordingLogger(),
  ...overrides,
});

describe('createCommandCardVersion function', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it(
    'projects assets after inserting the version row',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The storage mock returns the row as stored, with the next version number.
      const inserted = { ...commandCardNamingUnits, version: '1.0.1' };
      const createVersion = vi
        .fn<CommandCardStorage['createCommandCardVersion']>()
        .mockResolvedValue({ success: true, data: inserted });

      // Renderer and asset storage are shared stubs that count calls, so the projection can be counted.
      const useCaseDeps = deps({
        commandCardStorage: commandCardStorageDouble({
          createCommandCardVersion: createVersion,
        }),
      });

      const result = await createCommandCardVersion(
        useCaseDeps,
        commandCardNamingUnits,
      );

      expect(result).toStrictEqual({ success: true, data: inserted });
      // The same number of renders and stored assets: each projected asset is drawn once and stored once.
      expect(stubRenderer.renderCommandCard).toHaveBeenCalledTimes(3);
      expect(stubAssets.putImmutable).toHaveBeenCalledTimes(3);
    },
  );

  it(
    'deletes the version row when projection fails',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The version row is inserted successfully, so there is a row to take back.
      const inserted = { ...commandCardNamingUnits, version: '1.0.1' };
      const createVersion = vi
        .fn<CommandCardStorage['createCommandCardVersion']>()
        .mockResolvedValue({ success: true, data: inserted });
      // The rollback path: a version row whose assets did not project must be removed.
      const deleteVersion = vi
        .fn<CommandCardStorage['deleteCommandCardVersion']>()
        .mockResolvedValue({ success: true, data: undefined });
      // A renderer that fails, so projection after the insert cannot complete.
      const renderer: CommandCardRendererPort = {
        renderCommandCard: vi
          .fn<CommandCardRendererPort['renderCommandCard']>()
          .mockResolvedValue({
            success: false,
            message: 'render failed',
            status: 500,
          }),
      };

      const useCaseDeps = deps({
        commandCardStorage: commandCardStorageDouble({
          createCommandCardVersion: createVersion,
          deleteCommandCardVersion: deleteVersion,
        }),
        commandCardRenderer: renderer,
      });

      const result = await createCommandCardVersion(
        useCaseDeps,
        commandCardNamingUnits,
      );

      expect(result).toStrictEqual({
        success: false,
        message: 'render failed',
        status: 500,
      });
      // The failure is reported as the renderer said, and the half-created version row is deleted.
      expect(deleteVersion).toHaveBeenCalledWith(inserted);
    },
  );

  it(
    'deletes the version row when the unit-name lookup throws, then throws on',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The version row is inserted, so a throw after it leaves a row to take back.
      const inserted = {
        ...commandCardNamingUnits,
        id: 'command-a',
        version: '1.0.1',
      };
      const deleteVersion = vi
        .fn<CommandCardStorage['deleteCommandCardVersion']>()
        .mockResolvedValue({ success: true, data: undefined });
      // The unit names a printed card needs cannot be read: storage throws.
      const unitCardStorage = namedUnitCardStorage({
        getUnitCardsByIds: vi
          .fn<UnitCardStorage['getUnitCardsByIds']>()
          .mockRejectedValue(new Error('connection reset')),
      });
      // Held in a variable, not passed as a literal, so the spec compiles
      // whether or not the deps type names a logger yet.
      const useCaseDeps = {
        ...deps({
          commandCardStorage: commandCardStorageDouble({
            createCommandCardVersion: vi
              .fn<CommandCardStorage['createCommandCardVersion']>()
              .mockResolvedValue({ success: true, data: inserted }),
            deleteCommandCardVersion: deleteVersion,
          }),
          unitCardStorage,
        }),
        logger: recordingLogger(),
      };

      const publishing = createCommandCardVersion(
        useCaseDeps,
        commandCardNamingUnits,
      );

      // The throw still reaches the route edge, which answers 500 and logs it.
      await expect(publishing).rejects.toThrow('connection reset');
      // And the unprintable version is gone from the catalog first.
      expect(deleteVersion).toHaveBeenCalledWith(inserted);
    },
  );

  it(
    'logs a rollback that fails, and still answers the projection failure',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The version row is inserted, then its assets fail to draw.
      const inserted = {
        ...commandCardNamingUnits,
        id: 'command-a',
        version: '1.0.1',
      };
      const renderer: CommandCardRendererPort = {
        renderCommandCard: vi
          .fn<CommandCardRendererPort['renderCommandCard']>()
          .mockResolvedValue({
            success: false,
            message: 'render failed',
            status: 500,
          }),
      };
      // Deleting the row fails too, so the unprintable version stays.
      const logger = recordingLogger();
      const useCaseDeps = {
        ...deps({
          commandCardStorage: commandCardStorageDouble({
            createCommandCardVersion: vi
              .fn<CommandCardStorage['createCommandCardVersion']>()
              .mockResolvedValue({ success: true, data: inserted }),
            deleteCommandCardVersion: vi
              .fn<CommandCardStorage['deleteCommandCardVersion']>()
              .mockResolvedValue({
                success: false,
                message: 'database unreachable',
                status: 500,
              }),
          }),
          commandCardRenderer: renderer,
        }),
        logger,
      };

      const result = await createCommandCardVersion(
        useCaseDeps,
        commandCardNamingUnits,
      );

      // The author still hears why the publish failed.
      expect(result).toStrictEqual({
        success: false,
        message: 'render failed',
        status: 500,
      });
      // The operator hears that a version no one can print is left behind.
      expect(logger.errors).toStrictEqual([
        'Rolling back command card command-a version 1.0.1 failed; it stays in the catalog without its assets: database unreachable',
      ]);
    },
  );
});
