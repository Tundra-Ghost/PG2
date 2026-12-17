import { useLayoutEffect, useRef } from 'react';
import styles from './SettingsGear.module.css';

// Block background taps even during a slow, first-time settings download.
// The native dialog returns focus before Settings records its own opener.
export default function OpeningSettings({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    box.showModal();
    return () => box.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.opening}
      aria-label="Opening settings"
      data-park-covers=""
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <span role="status">Opening settings…</span>
      <button onClick={close}>Cancel</button>
    </dialog>
  );
}
