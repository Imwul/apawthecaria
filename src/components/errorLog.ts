/**
 * Keeps the last few console errors, warnings and uncaught errors in memory so a memo can carry them.
 * Nothing is sent anywhere: the list only leaves the device inside a memo file the player hands over.
 */
export type LoggedProblem = { time: string; kind: 'error' | 'warn' | 'uncaught' | 'rejection' | 'screen'; text: string };

export const MAX_LOGGED_PROBLEMS = 30;
const MAX_TEXT = 1500;
const problems: LoggedProblem[] = [];

export function describeValue(value: unknown): string {
  try {
    if (value instanceof Error) return `${value.name}: ${value.message}${value.stack ? `\n${value.stack}` : ''}`;
    if (typeof value === 'string') return value;
    if (value === undefined) return 'undefined';
    if (typeof value === 'object' && value !== null) return JSON.stringify(value) ?? String(value);
    return String(value);
  } catch {
    return '(읽을 수 없는 값)';
  }
}

export function recordProblem(kind: LoggedProblem['kind'], ...parts: unknown[]) {
  try {
    const text = parts.map(describeValue).join(' ').slice(0, MAX_TEXT);
    problems.push({ time: new Date().toISOString(), kind, text });
    if (problems.length > MAX_LOGGED_PROBLEMS) problems.splice(0, problems.length - MAX_LOGGED_PROBLEMS);
  } catch { /* logging must never break the app */ }
}

export const recentProblems = (): LoggedProblem[] => problems.map(item => ({ ...item }));
export const clearProblems = () => { problems.length = 0; };

type LogTarget = {
  console: Pick<Console, 'error' | 'warn'>;
  addEventListener: (type: string, listener: (event: any) => void) => void;
};
const installed = new WeakSet<object>();

/** Wraps console.error / console.warn (the original still runs) and listens for uncaught errors. */
export function installErrorLog(target: LogTarget) {
  if (installed.has(target)) return;
  installed.add(target);
  for (const kind of ['error', 'warn'] as const) {
    const original = target.console[kind];
    target.console[kind] = function (this: unknown, ...args: unknown[]) {
      recordProblem(kind, ...args);
      return original.apply(this, args);
    };
  }
  target.addEventListener('error', event => {
    const where = event?.filename ? ` (${String(event.filename).split('?')[0]}:${event.lineno ?? ''})` : '';
    recordProblem('uncaught', event?.error ?? event?.message ?? '알 수 없는 오류', where);
  });
  target.addEventListener('unhandledrejection', event => recordProblem('rejection', event?.reason ?? '알 수 없는 오류'));
}

const LOAD_FAILURE = /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading (?:CSS )?chunk|Unable to preload/i;

/** One plain sentence about what happened; the technical message goes into the memo file instead. */
export const describeFailure = (error: unknown) => LOAD_FAILURE.test(String((error as { message?: string } | null)?.message ?? error))
  ? '앱을 끝까지 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'
  : '화면을 그리다가 문제가 생겨서 멈췄어요.';
