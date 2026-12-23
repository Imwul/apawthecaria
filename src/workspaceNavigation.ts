/** Reveal an existing workspace without restarting its saved procedure. */
export const revealWorkspaceTarget = (element: HTMLElement): void => {
  let ancestor: HTMLElement | null = element;
  while (ancestor) {
    if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
    ancestor = ancestor.parentElement;
  }
  if (!element.matches('button,input,select,textarea,a[href],[tabindex]')) element.tabIndex = -1;
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  element.focus({ preventScroll: true });
};

/** The page that is open now; a page that is not open sends the reader to the top of the one that is. */
export const focusCurrentWorkspace = (targetId: string): void => {
  const currentDialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
  if (currentDialog) {
    revealWorkspaceTarget(currentDialog);
    return;
  }
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    const target = dialog || document.getElementById(targetId) || document.getElementById('play-folio-work') || document.getElementById('field-main');
    if (target) revealWorkspaceTarget(target);
  }));
};
