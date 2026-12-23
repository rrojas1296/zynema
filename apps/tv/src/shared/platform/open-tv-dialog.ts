export function openTvDialog(dialog: HTMLDialogElement | null, trigger: HTMLElement) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  // Older Chromium closes the dialog but can leave focus on the document.
  dialog.addEventListener(
    "close",
    () => {
      if (document.activeElement === document.body) trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
}
