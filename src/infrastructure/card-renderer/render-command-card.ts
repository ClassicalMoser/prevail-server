import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  DataErrorSignature,
  PrintCommandCard,
  RenderDetails,
} from '@ports';
import type { CommandCardRendererDeps } from './card-renderer-deps';
import { createRenderWorkspace } from './create-render-workspace';
import { runTypstCompile, templatePathInWorkspace } from './run-typst-compile';
import { toRenderFailure } from './to-render-failure';

// What an author reads when their command card cannot be drawn. Typst's own
// output names server paths and template internals, so it goes to the log.
const COMMAND_CARD_RENDER_FAILED = 'Failed to render command card';

/**
 * Renders a command card via the Typst CLI.
 *
 * 1. Creates a per-request workspace under the OS temp dir
 * 2. Writes card payload and render details JSON into that workspace
 * 3. Runs `typst compile` with `--root` set to the workspace
 */
const renderCommandCard = async (
  card: PrintCommandCard,
  details: RenderDetails,
  deps: CommandCardRendererDeps,
): Promise<DataErrorSignature<Buffer>> => {
  const workspace = await createRenderWorkspace(deps.assetsDir);

  try {
    // JSON inputs go in the workspace because the Typst template reads them by
    // relative path under --root; the card data is never interpolated into args.
    const { workspaceDir } = workspace;
    await writeFile(
      path.join(workspaceDir, 'command-card-data.json'),
      JSON.stringify({ card }, undefined, 2),
    );
    await writeFile(
      path.join(workspaceDir, 'details.json'),
      JSON.stringify(details, undefined, 2),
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
          templatePathInWorkspace(workspaceDir, 'command.typ'),
          details.format,
        ),
    );

    return { success: true, data: rendered };
  } catch (error) {
    // The detail is logged; the author gets the fixed message.
    const failure = toRenderFailure(
      error,
      COMMAND_CARD_RENDER_FAILED,
      deps.logger,
    );
    return failure;
  } finally {
    // Each render has its own temp directory; always remove it, success or not.
    await workspace.cleanup();
  }
};

export { renderCommandCard };
