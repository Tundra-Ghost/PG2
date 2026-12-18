// A native dialog scrolls to its first focusable control or autofocus target.
// For a tall briefing this can hide the warning and open on a confirmation.
// Keep the usual keyboard shortcut on sheets that already fit on screen.
export function showBriefing(dialog: HTMLDialogElement) {
  dialog.showModal();
  if (dialog.scrollHeight <= dialog.clientHeight + 1) return;
  dialog.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
