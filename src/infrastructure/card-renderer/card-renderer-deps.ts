import type { LoggerPort } from '@ports';
import type { ConcurrencyLimit } from './create-concurrency-limit';

/** Where the command-card renderer finds Typst templates, icons and fonts. */
interface CommandCardRendererDeps {
  /** Directory holding `templates`, `icons` and the font, copied into each render workspace. */
  assetsDir: string;
  /** Where a failed render's Typst stderr goes, since the author is only told it failed. */
  logger: LoggerPort;
  /** Shared with the other card renderer, so all Typst compiles together stay under one cap. */
  compileLimit: ConcurrencyLimit;
}

/** Typst assets location plus the only origin unit artwork may be fetched from. */
interface UnitCardRendererDeps {
  /** Origin an author's artwork URL must match before the server fetches it. */
  allowedMediaOrigin: string;
  /** Directory holding `templates`, `icons` and the font, copied into each render workspace. */
  assetsDir: string;
  /** Where a failed render or artwork fetch is detailed, since the author is only told it failed. */
  logger: LoggerPort;
  /** Shared with the other card renderer, so all Typst compiles together stay under one cap. */
  compileLimit: ConcurrencyLimit;
}

export type { CommandCardRendererDeps, UnitCardRendererDeps };
