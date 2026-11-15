import type { S3Client } from '@aws-sdk/client-s3';
import type { AssetStorage, LoggerPort, UploadResult } from '@ports';
import { objectExists } from '../object-exists';
import { putImmutable } from '../put-immutable';

/** The R2 bucket and client the asset storage port writes to. */
interface AssetStorageConfig {
  /** Bucket the card assets are written to and probed in. */
  bucket: string;
  client: S3Client;
  /** Where a failed write's R2 error is recorded before it is rethrown. */
  logger: LoggerPort;
}

/**
 * Close an R2 client and bucket into the {@link AssetStorage} port.
 *
 * @param config - Bucket name and S3 client pointed at R2.
 * Its logger records a failed write before the error is rethrown.
 * @returns Port methods that put immutably and probe existence by key.
 */
const createAssetStorage = (config: AssetStorageConfig): AssetStorage => ({
  putImmutable: async (key, body, assetType): Promise<UploadResult> =>
    await putImmutable({
      client: config.client,
      bucket: config.bucket,
      logger: config.logger,
      key,
      body,
      assetType,
    }),
  objectExists: async (key): Promise<boolean> =>
    await objectExists(config.client, config.bucket, key),
});

export type { AssetStorageConfig };
export { createAssetStorage };
