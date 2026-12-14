/**
 * The Park picker: a themed replacement for the native <select>.
 *
 *   <Picker label="Title" value={id} onChange={setId}
 *           options={[{ value: 'a', label: 'Street Pigeon', description: '…', icon: <svg/> }]} />
 *
 * A wooden-edged button shows the current choice. It opens a parchment list: a bottom sheet
 * on phones, a popover under the button on desktop. Keyboard: arrows, Home/End, Page keys,
 * Enter or Space to pick, Escape to close, letters to jump. Screen readers get a combobox
 * that controls a listbox. Focus goes back to the button when the list closes. With Reduce
 * Motion on, the list appears without sliding.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { prefersCalm } from '../../settings';
import { firstEnabled, listKey, typeAhead } from './pickerKeys';
import './picker.css';

export interface PickerOption<V extends string = string> {
  value: V;
  label: string;
  /** A second, smaller line under the label. */
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** Why a disabled option cannot be picked. Shown under it and read out. */
  disabledReason?: string;
  /** Not earned yet, rather than not allowed: a disabled option drawn without the line through it. */
  locked?: boolean;
}

export interface PickerProps<V extends string = string> {
  value: V;
  options: readonly PickerOption<V>[];
  onChange: (value: V) => void;
  /** Visible label text. Rendered above the button unless `hideLabel`. */
  label: string;
  hideLabel?: boolean;
  /** Shown on the button when no option matches `value`. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Extra class on the button, for screens that size it. */
  buttonClassName?: string;
  /** Extra class on the label text. */
  labelClassName?: string;
  title?: string;
  /** What the closed button shows for the chosen option. Default: its label. */
  valueText?: (option: PickerOption<V>) => string;
  /** 'blue' on the blue board screens (the puzzle editor), so the field and its sheet match them. */
  tone?: 'park' | 'blue';
}

const PHONE_QUERY = '(max-width: 600px), (pointer: coarse) and (max-width: 900px)';

function isPhone(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.(PHONE_QUERY).matches ?? false);
}

const join = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Picker<V extends string = string>({
  value, options, onChange, label, hideLabel, placeholder = 'Choose…', disabled, className, buttonClassName, labelClassName, title, valueText, tone = 'park',
}: PickerProps<V>) {
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-opt-${i}`;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [sheet, setSheet] = useState(false);
  const [calm, setCalm] = useState(false);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  /** Only keyboard moves scroll the list; touch and hover must not drag it about. */
  const keyMove = useRef(true);

  const selectedIndex = options.findIndex(o => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const place = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const width = Math.min(Math.max(r.width, 240), vw - 16);
    const left = Math.max(8, Math.min(r.left, vw - width - 8));
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const next = below >= 220 || below >= above
      ? { left, width, top: r.bottom + 4, maxHeight: Math.min(360, below) }
      : { left, width, bottom: vh - r.top + 4, maxHeight: Math.min(360, above) };
    setPos(prev => (prev && prev.left === next.left && prev.width === next.width && prev.top === next.top
      && prev.bottom === next.bottom && prev.maxHeight === next.maxHeight ? prev : next));
  }, []);

  const openList = useCallback((at?: number) => {
    if (disabled) return;
    const phone = isPhone();
    setSheet(phone);
    if (!phone) place();
    setCalm(prefersCalm());
    keyMove.current = true;
    setActive(at ?? (selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : firstEnabled(options)));
    setOpen(true);
  }, [disabled, options, selectedIndex, place]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  const choose = useCallback((i: number) => {
    const opt = options[i];
    if (!opt || opt.disabled) return;
    if (opt.value !== value) onChange(opt.value);
    close();
  }, [close, onChange, options, value]);

  const shown = open && (sheet || pos !== null);
  useLayoutEffect(() => {
    if (shown) listRef.current?.focus({ preventScroll: true });
  }, [shown]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open || active < 0 || !keyMove.current) return;
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  // Close on outside press, and follow the button on scroll or resize.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      // The phone sheet's backdrop closes on click instead, so the tap is used up there
      // and does not land on the screen behind once the sheet is gone.
      if (sheet) return;
      const t = e.target as Node;
      if (listRef.current?.parentElement?.contains(t) || buttonRef.current?.contains(t)) return;
      close(false);
    };
    const onMove = (e: Event) => {
      if (sheet || listRef.current?.contains(e.target as Node)) return;
      place();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, sheet, place, close]);

  const jump = (char: string, from: number) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < 700 ? t.text + char : char;
    t.at = now;
    return typeAhead(options, t.text, from);
  };

  const onListKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    keyMove.current = true;
    // A space in the middle of typing a name keeps searching, like a native select.
    const midWord = e.key === ' ' && typed.current.text && Date.now() - typed.current.at < 700;
    const action = midWord ? { type: 'type' as const, char: ' ' } : listKey(options, active, e.key);
    if (action.type === 'none') return;
    if (action.type !== 'close' || e.key === 'Escape') e.preventDefault();
    if (action.type === 'move' && action.index >= 0) setActive(action.index);
    else if (action.type === 'select') choose(action.index);
    else if (action.type === 'close') close(); // Tab then moves on from the button.
    else if (action.type === 'type') setActive(jump(action.char, active));
  };

  const onButtonKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (open) {
      // Focus normally sits in the list; if it lands back here, the keys still drive the list.
      onListKey(e);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openList();
    } else if (e.key.length === 1 && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Like a native select: typing on the closed button opens the list at the match.
      e.preventDefault();
      openList(jump(e.key, selectedIndex));
    }
  };

  const list = shown ? (
    <div
      className={join('park-sheet', 'park-picker-layer', sheet ? 'is-sheet' : 'is-popover', calm && 'is-calm', tone === 'blue' && 'is-blue')}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
    >
      <div
        className="park-picker-panel"
        style={sheet || !pos ? undefined : { left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
      >
        {sheet && (
          <div className="park-picker-head">
            <span className="park-picker-title" aria-hidden="true">{label}</span>
            <button type="button" className="park-plank park-picker-close" onClick={() => close()} aria-label={`Close ${label}`}>Done</button>
          </div>
        )}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={labelId}
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          className="park-picker-list"
          onKeyDown={onListKey}
        >
          {options.map((opt, i) => {
            const isSel = i === selectedIndex;
            const reasonId = opt.disabled && opt.disabledReason ? `${optionId(i)}-why` : undefined;
            return (
              <li
                key={opt.value}
                id={optionId(i)}
                role="option"
                aria-selected={isSel}
                aria-disabled={opt.disabled || undefined}
                aria-describedby={reasonId}
                className={join('park-picker-option', isSel && 'is-selected', i === active && 'is-active', opt.disabled && 'is-disabled', opt.locked && 'is-locked')}
                onPointerMove={e => {
                  if (e.pointerType !== 'mouse' || opt.disabled || active === i) return;
                  keyMove.current = false;
                  setActive(i);
                }}
                onClick={() => choose(i)}
              >
                {opt.icon && <span className="park-picker-icon" aria-hidden="true">{opt.icon}</span>}
                <span className="park-picker-text">
                  <span className="park-picker-label">{opt.label}</span>
                  {opt.description && <span className="park-picker-desc">{opt.description}</span>}
                  {reasonId && <span id={reasonId} className="park-picker-desc park-picker-why">{opt.disabledReason}</span>}
                </span>
                <span className="park-picker-check" aria-hidden="true">{isSel ? '✓' : ''}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  ) : null;

  return (
    <div className={join('park-picker', tone === 'blue' && 'is-blue', className)}>
      <span id={labelId} onClick={() => buttonRef.current?.focus()} className={hideLabel ? 'park-picker-sr' : (labelClassName ?? 'park-picker-labeltext')}>{label}</span>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId}
        disabled={disabled}
        title={title}
        className={join('park-picker-button', buttonClassName)}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKey}
      >
        {selected?.icon && <span className="park-picker-icon" aria-hidden="true">{selected.icon}</span>}
        <span className={join('park-picker-value', !selected && 'is-placeholder')}>{selected ? (valueText ? valueText(selected) : selected.label) : placeholder}</span>
        <span className="park-picker-caret" aria-hidden="true" />
      </button>
      {list && typeof document !== 'undefined' ? createPortal(list, document.body) : null}
    </div>
  );
}

export default Picker;
