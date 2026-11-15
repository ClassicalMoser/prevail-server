import { execFile as execFileCallback } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const execFile = promisify(execFileCallback);

// A card compiles in well under a second. A template or card data that sends
// Typst into a loop would otherwise hold a render slot, and the author's
// request, for as long as the process lives; 30 s leaves room for a slow host
// and still frees the slot.
const TYPST_COMPILE_TIMEOUT_MS = 30_000;

/**
 * Compile a Typst template in a workspace and return stdout as bytes.
 *
 * Output goes to `-` so the renderer never leaves a file on disk besides the
 * workspace inputs. Fonts resolve from the workspace root. A compile that
 * runs past 30 seconds is killed and rejects.
 *
 * @param workspaceDir - Temporary directory with templates and JSON inputs.
 * @param templatePath - Absolute path to the `.typ` entry file.
 * @param format - Typst `--format` value (`svg`, `pdf`, …).
 * @returns Compiled artifact bytes.
 */
const runTypstCompile = async (
  workspaceDir: string,
  templatePath: string,
  format: string,
): Promise<Buffer> => {
  // execFile with an argument array (no shell) keeps paths and format from being
  // interpreted as commands.
  // The compiled card is read back from stdout, so a render leaves nothing
  // behind for the next request to find or for a client to guess a path to.
  const { stdout } = await execFile(
    'typst',
    [
      'compile',
      templatePath,
      '-',
      '--root',
      workspaceDir,
      '--font-path',
      workspaceDir,
      '--format',
      format,
    ],
    {
      encoding: 'buffer',
      // Stdout holds the whole card; a larger one fails the render instead of
      // growing the server's memory without bound.
      maxBuffer: 10 * 1024 * 1024,
      // Past the timeout the compile is killed and execFile rejects, so the
      // renderer answers it as a failed render like any other compile error.
      // SIGKILL, because a Typst stuck in layout need not honour SIGTERM.
      timeout: TYPST_COMPILE_TIMEOUT_MS,
      killSignal: 'SIGKILL',
    },
  );
  const compiled = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  return compiled;
};

/**
 * Resolve a template path inside a render workspace.
 *
 * @param workspaceDir - Temporary workspace root.
 * @param templateName - `command.typ` or `unit.typ`.
 * @returns Absolute path under `templates/`.
 */
const templatePathInWorkspace = (
  workspaceDir: string,
  templateName: 'command.typ' | 'unit.typ',
): string => path.join(workspaceDir, 'templates', templateName);

export { runTypstCompile, templatePathInWorkspace };
