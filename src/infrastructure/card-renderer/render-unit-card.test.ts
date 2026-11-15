import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { renderUnitCard } from './render-unit-card';
import { recordingLogger, tempUnits } from '@testing';

// The Typst compile is stubbed to return a fixed buffer: the real compiler is
// an external binary, and this test covers only the render's own steps.
vi.mock(import('./run-typst-compile'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    runTypstCompile: vi.fn<() => Promise<Buffer>>(async () =>
      Buffer.from('compiled'),
    ),
  };
});

describe('renderUnitCard function', () => {
  let assetsDir = '';

  // A throwaway assets folder with the unit template, an icon and a font.
  beforeEach(async () => {
    vi.clearAllMocks();
    assetsDir = await mkdtemp(path.join(tmpdir(), 'prevail-unit-assets-'));
    await mkdir(path.join(assetsDir, 'templates'));
    await mkdir(path.join(assetsDir, 'icons'));
    await writeFile(path.join(assetsDir, 'templates', 'unit.typ'), '// unit');
    await writeFile(path.join(assetsDir, 'icons', 'mark.svg'), '<svg />');
    await writeFile(path.join(assetsDir, 'Cinzel-Regular.ttf'), 'font');
  });

  afterEach(async () => {
    await rm(assetsDir, { recursive: true, force: true });
  });

  it(
    'compiles a unit without artwork when unitImage is false',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { runTypstCompile } = await import('./run-typst-compile');
      // A catalog unit with its artwork URL cleared.
      const unit = tempUnits[0];
      assert.ok(unit !== undefined);

      const result = await renderUnitCard(
        { ...unit, imageUrl: null },
        // unitImage is false, so no artwork is fetched and the allowed origin
        // goes unused.
        { bleed: false, format: 'svg', unitImage: false },
        {
          allowedMediaOrigin: 'https://cdn.example',
          assetsDir,
          logger: recordingLogger(),
        },
      );

      // The compiler runs once for the unit.
      expect(runTypstCompile).toHaveBeenCalledTimes(1);
      // The compiled buffer is returned as the success data.
      expect(result).toStrictEqual({
        data: Buffer.from('compiled'),
        success: true,
      });
    },
  );

  it(
    'answers a fixed message and logs the Typst error when compile fails',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { runTypstCompile } = await import('./run-typst-compile');
      // Typst fails with stderr that names a server path; that text is for the
      // operator's log, not for the author who asked for the card.
      const typstError = Object.assign(new Error('Command failed: typst'), {
        stderr: 'error: file not found /srv/secret/unit.typ',
      });
      vi.mocked(runTypstCompile).mockRejectedValueOnce(typstError);
      const unit = tempUnits[0];
      assert.ok(unit !== undefined);
      const logger = recordingLogger();

      const result = await renderUnitCard(
        { ...unit, imageUrl: null },
        { bleed: false, format: 'svg', unitImage: false },
        { allowedMediaOrigin: 'https://cdn.example', assetsDir, logger },
      );

      // The author reads a fixed message with no server detail in it.
      expect(result).toStrictEqual({
        message: 'Failed to render unit card',
        status: 500,
        success: false,
      });
      // The operator's log keeps what Typst said.
      expect(logger.errors).toStrictEqual([
        'Failed to render unit card: error: file not found /srv/secret/unit.typ',
      ]);
    },
  );
});
