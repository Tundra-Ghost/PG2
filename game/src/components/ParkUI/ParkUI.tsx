/**
 * Shared Park-style pieces for menu screens (art direction 15.7). The look lives in
 * styles/park-skin.css; these wrappers just put the right classes on.
 *
 *   <ParkScreen className={styles.root}>…</ParkScreen>   a screen root: the park, dimmed, behind it
 *   <ParkPanel className={styles.card}>…</ParkPanel>     the parchment panel in a wooden frame
 *   <WoodSign as="h1">Puzzles</WoodSign>                 the screen's title on a wooden sign
 *   <Plank onClick={…}>Back</Plank>                      a wooden button (`primary` paints it blue)
 *   <ParkCard>…</ParkCard>                               a parchment card
 *   <Picker label="Title" value={v} options={…} onChange={…} />   a themed dropdown (Picker.tsx)
 *   <ParkEmpty action={<Plank …>Play a bot</Plank>}>No replays yet.</ParkEmpty>   an empty list
 */
import type { ButtonHTMLAttributes, ElementType, HTMLAttributes, ReactNode } from 'react';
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
