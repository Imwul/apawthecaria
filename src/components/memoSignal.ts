/** Lets the error screen (or anything else) ask the memo sheet to open, without sharing React state. */
export type MemoRequest = { error?: { message: string; stack?: string; componentStack?: string } };

const listeners = new Set<(request: MemoRequest) => void>();

export function onMemoRequest(listener: (request: MemoRequest) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Returns false when no memo sheet is mounted to answer. */
export function requestMemo(request: MemoRequest = {}) {
  listeners.forEach(listener => listener(request));
  return listeners.size > 0;
}
