import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createConcurrencyLimit } from './create-concurrency-limit';
import { renderCommandCard } from './render-command-card';
import { recordingLogger, tempCommandCards } from '@testing';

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

describe('renderCommandCard function', () => {
  let assetsDir = '';

  // A throwaway assets folder with the command template, an icon and a font.
  beforeEach(async () => {
    vi.clearAllMocks();
    assetsDir = await mkdtemp(path.join(tmpdir(), 'prevail-cmd-assets-'));
    await mkdir(path.join(assetsDir, 'templates'));
    await mkdir(path.join(assetsDir, 'icons'));
    await writeFile(
      path.join(assetsDir, 'templates', 'command.typ'),
      '// command',
    );
    await writeFile(path.join(assetsDir, 'icons', 'mark.svg'), '<svg />');
    await writeFile(path.join(assetsDir, 'Cinzel-Regular.ttf'), 'font');
  });

  afterEach(async () => {
    await rm(assetsDir, { recursive: true, force: true });
  });

  it(
    'writes card JSON and returns the Typst compile buffer',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { runTypstCompile } = await import('./run-typst-compile');
      // A catalog command card.
      const card = tempCommandCards[0];
      assert.ok(card !== undefined);

      const result = await renderCommandCard(
        card,
        // SVG output with no bleed and no unit image, which a command card does
        // not have.
        { bleed: false, format: 'svg', unitImage: false },
        {
          assetsDir,
          logger: recordingLogger(),
          compileLimit: createConcurrencyLimit(2),
        },
      );

      // The compiler runs once for the card.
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
        stderr: 'error: file not found /srv/secret/command.typ',
      });
      vi.mocked(runTypstCompile).mockRejectedValueOnce(typstError);
      const card = tempCommandCards[0];
      assert.ok(card !== undefined);
      const logger = recordingLogger();

      const result = await renderCommandCard(
        card,
        { bleed: false, format: 'svg', unitImage: false },
        { assetsDir, logger, compileLimit: createConcurrencyLimit(2) },
      );

      // The author reads a fixed message with no server detail in it.
      expect(result).toStrictEqual({
        message: 'Failed to render command card',
        status: 500,
        success: false,
      });
      // The operator's log keeps what Typst said.
      expect(logger.errors).toStrictEqual([
        'Failed to render command card: error: file not found /srv/secret/command.typ',
      ]);
    },
  );

  it(
    'waits for a free compile slot before running Typst',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      const { runTypstCompile } = await import('./run-typst-compile');
      const card = tempCommandCards[0];
      assert.ok(card !== undefined);
      // The shared limit has one slot, and another render is holding it.
      const compileLimit = createConcurrencyLimit(1);
      let releaseSlot = (): void => {
        /* Replaced once the holder starts. */
      };
      const holder = compileLimit.run(async () => {
        await new Promise<void>((resolve) => {
          releaseSlot = resolve;
        });
      });

      const rendering = renderCommandCard(
        card,
        { bleed: false, format: 'svg', unitImage: false },
        { assetsDir, logger: recordingLogger(), compileLimit },
      );
      // Long enough for the workspace to be built and the compile to be queued.
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 100);
      });

      // Typst has not run while the slot is taken.
      expect(runTypstCompile).toHaveBeenCalledTimes(0);

      // Once the other render finishes, this one compiles.
      releaseSlot();
      await holder;
      await rendering;
      expect(runTypstCompile).toHaveBeenCalledTimes(1);
    },
  );
});
