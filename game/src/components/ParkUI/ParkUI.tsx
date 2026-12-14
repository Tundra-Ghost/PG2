/**
 * Shared Park-style pieces for menu screens (art direction 15.7). The look lives in
 * styles/park-skin.css; these wrappers just put the right classes on.
 *
 *   <ParkScreen className={styles.root}>…</ParkScreen>   a screen root: the park, dimmed, behind it
 *   <ParkPanel className={styles.card}>…</ParkPanel>     the parchment panel in a wooden frame
 *   <h1 className="park-title">Puzzles</h1>               a screen's title (plain display type)
 *   <WoodSign>Pigeon Chess</WoodSign>                    a name painted on a wooden sign (park boards)
 *   <Plank onClick={…}>Save</Plank>                      a wooden button (`primary` paints it blue)
 *   <BackButton onClick={…} />                           the one Back button: a plank with a drawn arrow
 *   <ParkTopBar onBack={…} />                            a screen's top row: Back on the left, the gear on the right
 *   <ParkCard>…</ParkCard>                               a parchment card
 *   <ConnectionStatus state="online" />                  the game server line: a dot and a word
 *   <Picker label="Title" value={v} options={…} onChange={…} />   a themed dropdown (Picker.tsx)
 *   <ParkEmpty action={<Plank …>Play a bot</Plank>}>No replays yet.</ParkEmpty>   an empty list
 */
import type { ButtonHTMLAttributes, ElementType, HTMLAttributes, ReactNode } from 'react';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import gerald from '../../assets/characters/gerald/south.png';

const join = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export const PARK_SCREEN = 'park-screen';
export const PARK_SHEET = 'park-sheet';

export function ParkScreen({ as: Tag = 'main', className, ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={join(PARK_SCREEN, className)} {...rest} />;
}

export function ParkPanel({ as: Tag = 'div', className, ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={join('park-panel', className)} {...rest} />;
}

export function WoodSign({ as: Tag = 'h1', className, children, ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType; children: ReactNode }) {
  return <Tag className={join('park-sign', className)} {...rest}>{children}</Tag>;
}

export function Plank({ primary, className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type={type} className={join('park-plank', primary && 'is-primary', className)} {...rest} />;
}

/** The back arrow, drawn to match the gear icon's stroke. */
export function BackArrow() {
  return (
    <svg className="park-back-arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M19.5 12H5M11 5.5 4.5 12l6.5 6.5" />
    </svg>
  );
}

/**
 * The one Back button (#968): a wooden plank with a drawn arrow and a short word ("Back", "Menu",
 * "Puzzles"). Pass `label={null}` for the arrow alone in a tight bar; it then needs an `aria-label`.
 */
export function BackButton({ label = 'Back', className, type = 'button', ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { label?: ReactNode }) {
  return (
    <button type={type} className={join('park-plank', 'park-back', className)} {...rest}>
      <BackArrow />
      {label !== null && <span className="park-back-label">{label}</span>}
    </button>
  );
}

/**
 * A menu screen's top row, inside its panel: Back on the left, the Settings gear on the right
 * (#968). The gear here takes the corner, so the floating one steps aside. Anything passed as
 * children sits between them.
 */
export function ParkTopBar({ onBack, backLabel, backAriaLabel, className, children }: { onBack: () => void; backLabel?: ReactNode; backAriaLabel?: string; className?: string; children?: ReactNode }) {
  return (
    <div className={join('park-topbar', className)}>
      <BackButton label={backLabel} aria-label={backAriaLabel} onClick={onBack} />
      {children}
      <SettingsGear inline className="park-topbar-gear" />
    </div>
  );
}

/** The words for each game server state, shared by Play Online and 2v1 (#1025). */
export const CONNECTION_WORDS = { online: 'Connected', connecting: 'Connecting…', offline: 'Offline. Retrying…' } as const;

/** The one way to show the game server connection: a coloured dot and a short line. */
export function ConnectionStatus({ state, className }: { state: keyof typeof CONNECTION_WORDS; className?: string }) {
  return (
    <p className={join('park-conn', `is-${state}`, className)} role="status">
      <span className="park-conn-dot" aria-hidden="true" />
      {CONNECTION_WORDS[state]}
    </p>
  );
}

export function ParkCard({ as: Tag = 'div', className, ...rest }: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={join('park-card', className)} {...rest} />;
}

/** An empty list: Gerald, one friendly line, and at most one button that fixes it. */
export function ParkEmpty({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={join('park-empty', className)}>
      <img className="park-empty-bird" src={gerald} alt="" width={64} height={64} />
      <p className="park-empty-text">{children}</p>
      {action}
    </div>
  );
}

export { Picker } from './Picker';
export type { PickerOption, PickerProps } from './Picker';
