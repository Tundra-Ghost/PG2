import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';

/** The first inline script in index.html: it runs before anything else, also as the site's 404 page. */
const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];

/** Runs the script at an address. Returns where it sent the page, or the base it set. */
function run(pathname: string, search = '', notFound = true): { moved: string | null; base: string | null } {
  let moved: string | null = null;
  let base: string | null = null;
  const location = { pathname, search, hash: '', replace: (to: string) => { moved = to; } };
  const document = {
    documentElement: { hasAttribute: (name: string) => notFound && name === 'data-not-found' },
    createElement: () => ({ href: '' }),
    head: { appendChild: (el: { href: string }) => { base = el.href; } },
  };
  new Function('location', 'document', script)(location, document);
  return { moved, base };
}

describe('index.html address script', () => {
  it('a game address sets the base to the game folder', () => {
    expect(run('/play/replay', '?id=abcdefgh123')).toEqual({ moved: null, base: '/play/' });
    expect(run('/PG2/play/stats')).toEqual({ moved: null, base: '/PG2/play/' });
  });

  it('a replay link that lost "/play/" opens that replay, id and all', () => {
    expect(run('/replay', '?id=abcdefgh123').moved).toBe('/play/replay?id=abcdefgh123');
    expect(run('/replay/', '?id=abcdefgh123').moved).toBe('/play/replay?id=abcdefgh123');
    expect(run('/stats').moved).toBe('/play/stats');
  });

  it('moves once: the new address is inside the game folder', () => {
    expect(run(run('/replay', '?id=abcdefgh123').moved!).moved).toBeNull();
  });

  it('anything else goes to the site root, as before', () => {
    for (const path of ['/docs/missing.md', '/game/dist/foo', '/a/b/x', '/PG2/docs/x', '/PLAY/replay', '/missing.md']) {
      expect(run(path).moved).toBe('/');
    }
  });

  it('the real page (not the 404 copy) never moves', () => {
    expect(run('/replay', '?id=abcdefgh123', false).moved).toBeNull();
  });
});
