import { useLayoutEffect, useRef, type HTMLAttributes, type KeyboardEvent } from 'react';

/**
 * Keyboard rules for a radio group (WAI-ARIA): the arrow keys move to the
 * next or previous radio and wrap, Home and End go to the first and last,
 * and disabled radios are skipped. Returns the radio to move to, or null when
 * the key is not one of these or nothing can take focus.
 */
export function nextRadioIndex(key: string, current: number, disabled: readonly boolean[]): number | null {
  const count = disabled.length;
  const enabled = disabled.map((off, i) => (off ? -1 : i)).filter(i => i >= 0);
  if (enabled.length === 0) return null;
  if (key === 'Home') return enabled[0];
  if (key === 'End') return enabled[enabled.length - 1];
  const step = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0;
  if (step === 0) return null;
  for (let n = 1; n <= count; n++) {
    const i = (((current + step * n) % count) + count) % count;
    if (!disabled[i]) return i;
  }
  return null;
}

/** The one radio Tab reaches: the checked one, else the first enabled one. */
export function radioTabStop(checked: readonly boolean[], disabled: readonly boolean[]): number | null {
  const on = checked.findIndex((c, i) => c && !disabled[i]);
  if (on >= 0) return on;
  const first = disabled.findIndex(off => !off);
  return first >= 0 ? first : null;
}

/** This group's own radios, not those of a group nested inside it. */
function radiosIn(group: HTMLElement): HTMLButtonElement[] {
  return Array.from(group.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
    .filter(radio => radio.closest('[role="radiogroup"]') === group);
}

/**
 * Makes a `role="radiogroup"` element act like one: a single Tab stop
 * (roving tabindex), and arrow keys, Home and End move focus and the choice
 * together, by clicking the radio, so its own onClick picks it. When nothing
 * is checked (a mixed piece set), the keys move focus only, so a stray arrow
 * never replaces a choice the group cannot show. Spread the result on the
 * group element.
 */
export function useRadioGroup<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);

  // After every render: only the checked radio (or the first) is in the Tab order.
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const radios = radiosIn(group);
    const stop = radioTabStop(radios.map(r => r.getAttribute('aria-checked') === 'true'), radios.map(r => r.disabled));
    radios.forEach((radio, i) => { radio.tabIndex = i === stop ? 0 : -1; });
  });

  function onKeyDown(event: KeyboardEvent<T>) {
    const group = ref.current;
    // Leave browser and system shortcuts (Alt+Left is Back) alone, and let a nested group answer first.
    if (!group || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const radios = radiosIn(group);
    const current = radios.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    const next = nextRadioIndex(event.key, current, radios.map(r => r.disabled));
    if (next === null) return;
    event.preventDefault();
    if (next === current) return;
    radios[next].focus();
    if (radios.some(radio => radio.getAttribute('aria-checked') === 'true')) radios[next].click();
  }

  return { ref, onKeyDown };
}

/** A `div` with `role="radiogroup"` that acts like one (see useRadioGroup). */
export function RadioGroup({ onKeyDown, ...props }: HTMLAttributes<HTMLDivElement>) {
  const group = useRadioGroup<HTMLDivElement>();
  return (
    <div
      {...props}
      role="radiogroup"
      ref={group.ref}
      onKeyDown={event => {
        onKeyDown?.(event);
        group.onKeyDown(event);
      }}
    />
  );
}
