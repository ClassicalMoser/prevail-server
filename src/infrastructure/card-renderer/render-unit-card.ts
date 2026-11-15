import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DataErrorSignature, RenderDetails } from '@ports';
import type { UnitType } from '@classicalmoser/prevail-rules/domain';
import type { UnitCardRendererDeps } from './card-renderer-deps';
import { createRenderWorkspace } from './create-render-workspace';
import { fetchUnitArtwork } from './fetch-unit-artwork';
import { runTypstCompile, templatePathInWorkspace } from './run-typst-compile';
import { toRenderFailure } from './to-render-failure';

// What an author reads when their unit card cannot be drawn. Typst's own
// output names server paths and template internals, so it goes to the log.
const UNIT_CARD_RENDER_FAILED = 'Failed to render unit card';

const resolveUnitImage = async (
  workspaceDir: string,
  imageUrl: string | null,
  deps: UnitCardRendererDeps,
): Promise<DataErrorSignature<boolean>> => {
  // A unit with no artwork still renders; the template draws it without an
  // image because `unitImage` is false.
  if (imageUrl === null) {
    return { success: true, data: false };
  }

  // The template reads the artwork by this fixed name under --root, so it
  // does not matter what the author's URL was called.
  const destinationPath = path.join(workspaceDir, 'unit-image.png');
  const fetched = await fetchUnitArtwork(
    imageUrl,
    destinationPath,
    deps.allowedMediaOrigin,
    deps.logger,
  );
  return fetched;
};

/**
 * Render one unit card to a buffer through a temporary Typst workspace.
 *
 * The workspace gets a copy of the templates and, when the details ask for
 * it, the unit artwork downloaded from an allowed origin. Compile writes to
 * stdout. The workspace is removed after the compile, success or failure.
 *
 * @param unitType - Domain unit type, including artwork URL and stats.
 * @param details - Format, bleed, and whether to embed the unit image.
 * @param deps - Assets directory and the allowed media origin.
 * The logger in deps receives a failed compile's detail.
 * @returns The compiled bytes, or an error envelope when compile fails.
 */
const renderUnitCard = async (
  unitType: UnitType,
  details: RenderDetails,
  deps: UnitCardRendererDeps,
): Promise<DataErrorSignature<Buffer>> => {
  const workspace = await createRenderWorkspace(deps.assetsDir);

  try {
    const { workspaceDir } = workspace;

    // Artwork is fetched before compiling because Typst cannot reach the network;
    // a rejected origin or failed download stops the render with that error.
    const unitImageResult = await resolveUnitImage(
      workspaceDir,
      unitType.imageUrl,
      deps,
    );
    if (!unitImageResult.success) {
      return unitImageResult;
    }

    // `unitImage` tells the template whether the downloaded artwork file exists.
    const renderDetails: RenderDetails = {
      ...details,
      unitImage: unitImageResult.data,
    };

    await writeFile(
      path.join(workspaceDir, 'unit-card-data.json'),
      JSON.stringify({ unitType }, undefined, 2),
    );
    await writeFile(
      path.join(workspaceDir, 'details.json'),
      JSON.stringify(renderDetails, undefined, 2),
    );

    // `details.format` (svg, pdf) and bleed come from the print request: the same
    // card is rendered flat for screen or with bleed for the print shop.
    // The compile waits for a slot on the limit both renderers share, so a
    // burst of previews or a publish cannot start more Typst processes than
    // the host can run.
    const rendered = await deps.compileLimit.run(
      async () =>
        await runTypstCompile(
          workspaceDir,
          templatePathInWorkspace(workspaceDir, 'unit.typ'),
          renderDetails.format,
        ),
    );

    return { success: true, data: rendered };
  } catch (error) {
    // The detail is logged; the author gets the fixed message.
    const failure = toRenderFailure(
      error,
      UNIT_CARD_RENDER_FAILED,
      deps.logger,
    );
    return failure;
  } finally {
    // Each render has its own temp directory; always remove it, success or not.
    await workspace.cleanup();
  }
};

export { renderUnitCard };
