import { promisify } from 'node:util';
import { runTypstCompile, templatePathInWorkspace } from './run-typst-compile';

// Typst is an external binary, so execFile is replaced: these cases read the
// options the compile is started with. The module promisifies execFile, so the
// stand-in is the promisified form, hung where `promisify` looks for it.
const { execFileAsync } = vi.hoisted(() => ({
  execFileAsync: vi.fn<
    (
      file: string,
      args: string[],
      options: object,
    ) => Promise<{ stdout: Buffer; stderr: string }>
  >(async () => ({ stdout: Buffer.from('compiled'), stderr: '' })),
}));

vi.mock(import('node:child_process'), async (importOriginal) => {
  const actual = await importOriginal();
  const execFile = Object.assign(vi.fn<() => void>(), {
    [promisify.custom]: execFileAsync,
  }) as unknown as typeof actual.execFile; // the module reaches execFile only through promisify, so only that form is supplied
  return { ...actual, execFile };
});

describe('templatePathInWorkspace function', () => {
  it(
    'joins the workspace templates folder with the named template',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // Typst is run on the workspace copy of the template, not the shared
      // assets.
      const path = templatePathInWorkspace('/tmp/ws', 'command.typ');

      expect(path).toBe('/tmp/ws/templates/command.typ');
    },
  );
});

describe('runTypstCompile function', () => {
  it(
    'starts Typst with a 30 second timeout that kills it with SIGKILL',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // A template that never finishes would hold a render slot and the
      // author's request forever; the timeout ends it as a render failure.
      const compiled = await runTypstCompile(
        '/tmp/ws',
        '/tmp/ws/templates/unit.typ',
        'svg',
      );

      expect(compiled).toStrictEqual(Buffer.from('compiled'));
      expect(execFileAsync).toHaveBeenCalledWith(
        'typst',
        expect.any(Array),
        expect.objectContaining({ killSignal: 'SIGKILL', timeout: 30_000 }),
      );
    },
  );
});
