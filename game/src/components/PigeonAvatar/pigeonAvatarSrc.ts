import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PigeonAvatar from './PigeonAvatar';

const cache = new Map<string, string>();

/**
 * The pigeon avatar as an image URL, for places that take a picture (match banners,
 * the chat feed). Drawn once per look and kept.
 */
export function pigeonAvatarSrc(parts: Partial<Record<string, string>> | null | undefined): string | null {
  if (!parts) return null;
  const key = JSON.stringify(parts);
  const known = cache.get(key);
  if (known) return known;
  const svg = renderToStaticMarkup(createElement(PigeonAvatar, { parts, size: 100 })).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, src);
  return src;
}
