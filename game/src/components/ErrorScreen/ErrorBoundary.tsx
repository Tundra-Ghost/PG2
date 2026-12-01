import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../../errorReport';
import { appBase, pathFor } from '../../routes';
import styles from './ErrorScreen.module.css';

/** Shown instead of a blank page when the app crashes. */
export function ErrorScreen() {
  const backToMenu = () => {
    // A full load: whatever state crashed the app is left behind.
    window.location.assign(pathFor('menu', appBase(window.location.pathname)));
  };
  return (
    <div className={styles.root}>
      <div className={styles.card} role="alert">
        <h1 className={styles.title}>Something went wrong</h1>
        <p className={styles.text}>
          The game hit a bug and had to stop. We have been sent a report about it. Saved games and your profile are
          safe.
        </p>
        <button type="button" className={styles.button} onClick={backToMenu} autoFocus>
          Back to menu
        </button>
      </div>
    </div>
  );
}

/** Catches render crashes anywhere below it, reports them, and shows the error screen. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // The component stack points at the screen that broke when the JS stack is all framework.
    if (error instanceof Error && info.componentStack) {
      const top = info.componentStack.trim().split('\n').slice(0, 3).join('\n');
      error.stack = `${error.stack ?? ''}\n--- components\n${top}`;
    }
    reportError('render', error);
  }

  render() {
    return this.state.crashed ? <ErrorScreen /> : this.props.children;
  }
}
