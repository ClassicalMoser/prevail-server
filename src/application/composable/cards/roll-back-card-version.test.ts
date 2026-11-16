import type { DataErrorSignature } from '@ports';
import { recordingLogger } from '@testing';
import { rollBackCardVersion } from './roll-back-card-version';

describe('rollBackCardVersion function', () => {
  it(
    'logs nothing when the version row is deleted',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Storage deletes the row, so the catalog holds nothing unprintable.
      const logger = recordingLogger();
      const deleteVersion = vi
        .fn<() => Promise<DataErrorSignature<void>>>()
        .mockResolvedValue({ success: true, data: undefined });

      await rollBackCardVersion({
        deleteVersion,
        logger,
        label: 'unit card unit-a version 1.0.1',
      });

      expect(deleteVersion).toHaveBeenCalledTimes(1);
      expect(logger.errors).toStrictEqual([]);
    },
  );

  it(
    'logs a delete that storage refuses, naming the version',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Storage answers a failure, so the unprintable version stays.
      const logger = recordingLogger();

      await rollBackCardVersion({
        deleteVersion: async () => ({
          success: false,
          message: 'database unreachable',
          status: 500,
        }),
        logger,
        label: 'unit card unit-a version 1.0.1',
      });

      expect(logger.errors).toStrictEqual([
        'Rolling back unit card unit-a version 1.0.1 failed; it stays in the catalog without its assets: database unreachable',
      ]);
    },
  );

  it(
    'logs a delete that throws, and does not throw itself',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A thrown string, not an Error, so the logged line has no stack and
      // can be written here in full.
      const logger = recordingLogger();
      const deleteVersion = vi
        .fn<() => Promise<DataErrorSignature<void>>>()
        .mockRejectedValue('socket closed');

      const rolledBack = rollBackCardVersion({
        deleteVersion,
        logger,
        label: 'command card command-a version 2.0.0',
      });

      // The publish's own failure is what the author hears, so the rollback
      // settles quietly rather than replacing it.
      await expect(rolledBack).resolves.toBeUndefined();
      expect(logger.errors).toStrictEqual([
        'Rolling back command card command-a version 2.0.0 failed; it stays in the catalog without its assets: socket closed',
      ]);
    },
  );
});
