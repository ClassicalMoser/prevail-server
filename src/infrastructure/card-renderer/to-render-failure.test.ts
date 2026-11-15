import { toRenderFailure } from './to-render-failure';
import { recordingLogger } from '@testing';

describe('toRenderFailure function', () => {
  it(
    'logs Typst stderr and answers only the fixed message',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A compile error as execFile rejects it: stderr holds Typst's diagnostic.
      const error = Object.assign(new Error('Command failed: typst'), {
        stderr: '  error: unknown variable /srv/card.typ\n',
      });
      const logger = recordingLogger();

      const failure = toRenderFailure(error, 'Failed to render card', logger);

      // The envelope carries only the fixed text.
      expect(failure).toStrictEqual({
        message: 'Failed to render card',
        status: 500,
        success: false,
      });
      // The log carries the trimmed stderr.
      expect(logger.errors).toStrictEqual([
        'Failed to render card: error: unknown variable /srv/card.typ',
      ]);
    },
  );

  it('logs the error message when stderr is empty', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // A timed-out compile is killed before Typst writes anything.
    const error = Object.assign(new Error('Command failed: typst killed'), {
      stderr: '',
    });
    const logger = recordingLogger();

    toRenderFailure(error, 'Failed to render card', logger);

    expect(logger.errors).toStrictEqual([
      'Failed to render card: Command failed: typst killed',
    ]);
  });

  it('logs a thrown non-Error as a string', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const logger = recordingLogger();

    // Something threw a bare string.
    toRenderFailure('disk full', 'Failed to render card', logger);

    expect(logger.errors).toStrictEqual(['Failed to render card: disk full']);
  });
});
