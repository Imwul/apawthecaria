import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearProblems, installErrorLog, MAX_LOGGED_PROBLEMS, recentProblems, recordProblem } from './errorLog';

function fakeWindow() {
  const listeners: Record<string, (event: any) => void> = {};
  const error = vi.fn(), warn = vi.fn();
  return { target: { console: { error, warn }, addEventListener: (type: string, listener: (event: any) => void) => { listeners[type] = listener; } }, listeners, error, warn };
}

describe('error log for memos', () => {
  beforeEach(clearProblems);

  it('keeps console errors and warnings and still calls the original console', () => {
    const { target, error, warn } = fakeWindow();
    installErrorLog(target);
    installErrorLog(target);
    target.console.error('저장 실패', new Error('quota'), { slot: 2 });
    target.console.warn('느림');
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toBe('저장 실패');
    expect(warn).toHaveBeenCalledWith('느림');
    const [first, second] = recentProblems();
    expect(first.kind).toBe('error');
    expect(first.text).toContain('저장 실패 Error: quota');
    expect(first.text).toContain('{"slot":2}');
    expect(second).toMatchObject({ kind: 'warn', text: '느림' });
  });

  it('records uncaught errors and unhandled rejections', () => {
    const { target, listeners } = fakeWindow();
    installErrorLog(target);
    listeners.error({ message: 'x is undefined', filename: 'http://host/assets/index-abc.js?v=1', lineno: 12 });
    listeners.unhandledrejection({ reason: new Error('offline') });
    expect(recentProblems().map(item => item.kind)).toEqual(['uncaught', 'rejection']);
    expect(recentProblems()[0].text).toContain('x is undefined');
    expect(recentProblems()[0].text).toContain('index-abc.js:12');
    expect(recentProblems()[0].text).not.toContain('?v=1');
    expect(recentProblems()[1].text).toContain('offline');
  });

  it('keeps only the latest thirty and survives values that cannot be printed', () => {
    const loop: Record<string, unknown> = {}; loop.self = loop;
    recordProblem('error', loop);
    for (let index = 0; index < MAX_LOGGED_PROBLEMS + 5; index += 1) recordProblem('warn', `w${index}`);
    const kept = recentProblems();
    expect(kept).toHaveLength(MAX_LOGGED_PROBLEMS);
    expect(kept.at(-1)!.text).toBe(`w${MAX_LOGGED_PROBLEMS + 4}`);
    expect(kept[0].text).toBe('w5');
  });
});
