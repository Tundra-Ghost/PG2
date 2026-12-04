import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Picker } from './Picker';
import { listKey, stepIndex, typeAhead, type PickerItem } from './pickerKeys';

const items: PickerItem[] = [
  { label: 'Street Pigeon' },
  { label: 'Rookery Scout' },
  { label: 'Bread Bandit', disabled: true },
  { label: 'Bench Baron' },
  { label: 'Roof Runner' },
];

describe('picker keyboard', () => {
  it('arrows move and skip disabled options', () => {
    expect(listKey(items, 1, 'ArrowDown')).toEqual({ type: 'move', index: 3 });
    expect(listKey(items, 3, 'ArrowUp')).toEqual({ type: 'move', index: 1 });
  });

  it('stays put at the ends', () => {
    expect(stepIndex(items, 4, 1)).toBe(4);
    expect(stepIndex(items, 0, -1)).toBe(0);
  });

  it('Home and End go to the first and last enabled option', () => {
    expect(listKey([{ label: 'x', disabled: true }, ...items], 3, 'Home')).toEqual({ type: 'move', index: 1 });
    expect(listKey(items, 0, 'End')).toEqual({ type: 'move', index: 4 });
  });

  it('Enter and Space select the active option, but never a disabled one', () => {
    expect(listKey(items, 3, 'Enter')).toEqual({ type: 'select', index: 3 });
    expect(listKey(items, 1, ' ')).toEqual({ type: 'select', index: 1 });
    expect(listKey(items, 2, 'Enter')).toEqual({ type: 'none' });
  });

  it('Escape and Tab close', () => {
    expect(listKey(items, 0, 'Escape')).toEqual({ type: 'close' });
    expect(listKey(items, 0, 'Tab')).toEqual({ type: 'close' });
  });

  it('letters become type-ahead', () => {
    expect(listKey(items, 0, 'b')).toEqual({ type: 'type', char: 'b' });
    expect(listKey(items, 0, 'Shift')).toEqual({ type: 'none' });
  });

  it('type-ahead jumps to a match, skips disabled, and cycles on repeats', () => {
    expect(typeAhead(items, 'b', 0)).toBe(3); // Bread Bandit is disabled
    expect(typeAhead(items, 'r', 0)).toBe(1);
    expect(typeAhead(items, 'r', 1)).toBe(4);
    expect(typeAhead(items, 'rr', 4)).toBe(1); // wraps round
    expect(typeAhead(items, 'roof', 0)).toBe(4);
    expect(typeAhead(items, 'zz', 2)).toBe(2);
  });

  it('type-ahead works with nothing chosen yet', () => {
    expect(typeAhead(items, 's', -1)).toBe(0);
    expect(typeAhead(items, 'bench', -1)).toBe(3);
  });

  it('Page keys jump several enabled options and stop at the ends', () => {
    expect(listKey(items, 0, 'PageDown')).toEqual({ type: 'move', index: 4 });
    expect(listKey(items, 4, 'PageUp')).toEqual({ type: 'move', index: 0 });
  });

  it('arrows from no active option start at the first or last enabled one', () => {
    expect(listKey(items, -1, 'ArrowDown')).toEqual({ type: 'move', index: 0 });
    expect(listKey(items, -1, 'ArrowUp')).toEqual({ type: 'move', index: 4 });
  });
});

describe('picker markup', () => {
  const render = (props: Partial<Parameters<typeof Picker>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(Picker, {
        label: 'Title',
        value: 'b',
        onChange: () => {},
        options: [
          { value: 'a', label: 'Street Pigeon' },
          { value: 'b', label: 'Rookery Scout' },
        ],
        ...props,
      }),
    );

  it('is a labelled combobox showing the current choice', () => {
    const html = render();
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/aria-labelledby="[^"]+-label"/);
    expect(html).toContain('>Title</span>');
    expect(html).toContain('Rookery Scout');
    expect(html).not.toContain('<select');
  });

  it('shows the placeholder when nothing matches', () => {
    expect(render({ value: 'zzz', placeholder: 'Pick one' })).toContain('Pick one');
  });
});
