import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusCurrentWorkspace } from './workspaceNavigation';

class Part {
  parentElement: Part | null = null;
  tabIndex = 0;
  matches = vi.fn(() => false);
  focus = vi.fn();
  scrollIntoView = vi.fn();
}
class Fold extends Part { open = false; }

const page = (parts: Record<string, Part>, dialog: Part | null = null) => {
  vi.stubGlobal('HTMLDetailsElement', Fold);
  vi.stubGlobal('document', { querySelector: () => dialog, getElementById: (id: string) => parts[id] || null });
  vi.stubGlobal('window', { requestAnimationFrame: (callback: FrameRequestCallback) => { callback(0); return 1; } });
};
afterEach(() => vi.unstubAllGlobals());

describe('turning to a part of the open page', () => {
  it('goes to an open window first', () => {
    const dialog = new Part(); const target = new Part();
    page({ 'treatment-workspace': target }, dialog);
    focusCurrentWorkspace('treatment-workspace');
    expect(dialog.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(dialog.tabIndex).toBe(-1);
    expect(target.focus).not.toHaveBeenCalled();
  });

  it('opens every fold around the part', () => {
    const outer = new Fold(); const inner = new Fold(); const target = new Part();
    inner.parentElement = outer; target.parentElement = inner;
    page({ 'patient-acquisition-panel': target });
    focusCurrentWorkspace('patient-acquisition-panel');
    expect([outer.open, inner.open]).toEqual([true, true]);
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('shows the page that is open when the part belongs to another one', () => {
    const work = new Part(); const main = new Part();
    page({ 'play-folio-work': work, 'field-main': main });
    focusCurrentWorkspace('barrow-panel');
    expect(work.focus).toHaveBeenCalled();
    expect(main.focus).not.toHaveBeenCalled();
  });
});
