import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AVATARS, GERALD_SKINS } from '../../characters';
import PortraitArt from './PortraitArt';

const draw = (src: string) => renderToStaticMarkup(<PortraitArt src={src} className="frame" />);

describe('match portraits', () => {
  it('maps the full cast to painted portraits, preserving speaker aliases', () => {
    for (const [name, url] of Object.entries(AVATARS)) {
      expect(draw(url), name).not.toContain(url);
    }
    expect(draw(AVATARS.priya)).toEqual(draw(AVATARS.twins));
    expect(draw(AVATARS.diplomat)).not.toEqual(draw(AVATARS['diplomat-unmasked']));
  });

  it('keeps personal photos and companion costumes as supplied', () => {
    for (const url of ['profile.png', GERALD_SKINS.corporate, GERALD_SKINS.goth]) {
      expect(draw(url)).toContain(`src="${url}"`);
      expect(draw(url)).toContain('alt=""');
    }
  });
});
