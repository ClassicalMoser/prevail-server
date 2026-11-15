import { requireEnv } from './require-env';

/**
 * Read the one origin unit-card artwork may be loaded from.
 *
 * Unit cards render an image by URL, so the renderer is only allowed to fetch
 * from this origin; an author cannot point a card at an arbitrary host.
 *
 * @param env - The process environment.
 * @returns The `ALLOWED_MEDIA_ORIGIN` value, checked to be a URL.
 */
const readAllowedMediaOrigin = (
  env: Readonly<Record<string, string | undefined>>,
): string => {
  const origin = requireEnv(env, 'ALLOWED_MEDIA_ORIGIN');
  // Fail at startup on a typo, not later when a unit-card preview is refused.
  if (!URL.canParse(origin)) {
    throw new Error('ALLOWED_MEDIA_ORIGIN must be a valid URL origin');
  }
  // Artwork is fetched over http(s), and the renderer compares origins only:
  // another scheme could never match a fetch, and a path would be silently
  // ignored, letting an author reach the whole host when one folder was meant.
  const url = new URL(origin);
  const isWebScheme = url.protocol === 'https:' || url.protocol === 'http:';
  const isBareOrigin =
    url.pathname === '/' && url.search === '' && url.hash === '';
  if (!isWebScheme || !isBareOrigin) {
    throw new Error('ALLOWED_MEDIA_ORIGIN must be an http or https origin');
  }
  return origin;
};

export { readAllowedMediaOrigin };
