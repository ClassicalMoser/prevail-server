import type { AssetStorage, DataErrorSignature } from '@ports';
import type { CardAssetTarget } from './card-asset-keys';

// What an author reads when a rendered card cannot be stored. The vendor's
// error can name the bucket or account; the asset-storage adapter logs it
// before rethrowing, so nothing is lost by answering a fixed text.
const STORE_CARD_ASSET_FAILED = 'Failed to store card asset';

/**
 * Turn a failed asset upload into a storage error envelope.
 *
 * TODO(wrong): the next sentence predates the fixed message described below.
 * The message is the thrown error's message when there is one, so a renderer
 * or S3 failure stays visible to the use case that asked for the projection.
 * The upload's thrown message is no longer answered: the asset-storage adapter
 * logs it, and the envelope carries `STORE_CARD_ASSET_FAILED`, so the use case
 * still sees the failure while the author reads no vendor detail. A renderer
 * failure does not pass through here; `putRenderedAsset` returns it as-is.
 */
const toUploadError = (): DataErrorSignature<void> => ({
  success: false,
  message: STORE_CARD_ASSET_FAILED,
  status: 500,
});

/**
 * Render one card asset and store it under the target key.
 *
 * A render failure is returned as-is. A thrown upload becomes an error
 * envelope so the caller can stop the rest of the projection.
 *
 * @param assetStorage - Immutable object store for card assets.
 * @param target - Key and type for the object being written.
 * @param renderResult - Bytes from the renderer, or a prior render failure.
 * @returns Success when the object is stored, or an error envelope.
 */
const putRenderedAsset = async (
  assetStorage: AssetStorage,
  target: CardAssetTarget,
  renderResult: DataErrorSignature<Buffer>,
): Promise<DataErrorSignature<void>> => {
  // Nothing to store when the card could not be drawn; the author sees the
  // renderer's failure rather than an empty file under a published key.
  if (!renderResult.success) {
    return renderResult;
  }

  // putImmutable: keys are content-addressed by card id and version, so a
  // re-render never overwrites a file a player may already have printed.
  try {
    await assetStorage.putImmutable(target.key, renderResult.data, target.type);
    return { success: true, data: undefined };
  } catch {
    const uploadError = toUploadError();
    return uploadError;
  }
};

export { putRenderedAsset };
