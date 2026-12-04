import { pigeonLayers } from './PigeonAvatar';

const cache = new Map<string, string>();

/**
 * The pigeon avatar as an image URL, for places that take a picture (match banners,
 * the chat feed). Drawn once per look and kept. Built as a plain string, so the
 * menu does not need react-dom/server.
 */
export function pigeonAvatarSrc(parts: Partial<Record<string, string>> | null | undefined): string | null {
  if (!parts) return null;
  const key = JSON.stringify(parts);
  const known = cache.get(key);
  if (known) return known;
  const images = pigeonLayers(parts)
    .map(({ src }) => `<image href="${src}" x="0" y="0" width="64" height="64" style="image-rendering:pixelated"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100" height="100">${images}</svg>`;
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, src);
  return src;
}
