import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MatchTicker } from './MatchDrawer';

// Read from disk through Node's own module loader, as hoverMedia.test.ts does (no Node types here).
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): { readFileSync(path: string, encoding: 'utf8'): string } } }).process;
const css = (path: string) => nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/components/${path}`, 'utf8');

describe('Moves and chat ticker read-out', () => {
  it('reads the line from one live region beside the button, not inside it', () => {
    const html = renderToStaticMarkup(createElement(MatchTicker, { line: 'Rook declined the draw.', announce: 'Rook declined the draw.', onOpen: () => {} }));
    const button = html.slice(0, html.indexOf('</button>'));
    expect(button).not.toMatch(/aria-live|role="status"/);
    expect(html.slice(html.indexOf('</button>'))).toMatch(/role="status">Rook declined the draw\.</);
  });

  it('keeps moves quiet: only the announce line is read out', () => {
    const html = renderToStaticMarkup(createElement(MatchTicker, { line: '1. e4', onOpen: () => {} }));
    expect(html).toMatch(/role="status"><\/span>/);
  });

  it('hides the status bar read-out exactly where the ticker reads it out', () => {
    const ticker = css('MatchDrawer/MatchDrawer.module.css');
    const status = css('GameStatus/GameStatus.module.css');
    for (const query of ['@media (max-width: 720px) {', '@media (orientation: landscape) and (max-height: 520px) {']) {
      expect(ticker.split(query).slice(1).some(block => block.split('@media')[0].includes('.tickerLive'))).toBe(true);
      expect(status.split(query).slice(1).some(block => block.split('@media')[0].includes('.srOnly.inTicker'))).toBe(true);
    }
  });
});
