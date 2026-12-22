import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import AppErrorBoundary, { ErrorScreen } from './AppErrorBoundary';
import { describeFailure } from './errorLog';
import { SAVE_KEY, type StorageLike } from './memoReport';
import { onMemoRequest } from './memoSignal';

const RAW = '{"bio":{"name":"시드13"},"journals":[{"text":"첫 장"}]}';
const storageOf = (raw: string | null): StorageLike & { setItem: () => void; removeItem: () => void } => ({
  getItem: key => (key === SAVE_KEY ? raw : null), setItem: vi.fn(), removeItem: vi.fn(),
});

/** Finds a button in a rendered element tree by its text, so its handler can be called without a browser. */
function findButton(node: any, text: string): ReactElement<any> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) { for (const child of node) { const hit = findButton(child, text); if (hit) return hit; } return null; }
  if (node.type === 'button' && node.props.children === text) return node;
  return findButton(node.props?.children, text);
}

describe('error screen', () => {
  it('shows the calm Korean screen with the three actions', () => {
    const html = renderToStaticMarkup(<ErrorScreen error={new Error('Cannot read properties of undefined')} storage={storageOf(RAW)} />);
    expect(html).toContain('기록은 안전해요');
    expect(html).toContain('화면을 그리다가 문제가 생겨서 멈췄어요.');
    for (const label of ['다시 열기', '백업 받기', '메모 남기기']) expect(html).toContain(`>${label}</button>`);
    expect(html).not.toContain('Cannot read properties');
    expect(html).not.toContain('disabled');
  });

  it('does not claim a record is safe when none is stored, and turns the backup off', () => {
    const html = renderToStaticMarkup(<ErrorScreen error={new Error('x')} storage={storageOf(null)} />);
    expect(html).not.toContain('기록은 안전해요');
    expect(html).toContain('아직 이 기기에 저장된 기록이 없어서');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>백업 받기/);
    expect(renderToStaticMarkup(<ErrorScreen error={new Error('x')} storage={{ getItem: () => { throw new Error('blocked'); } }} />)).toContain('화면이 멈췄어요');
  });

  it('explains a failed load of the app in plain words', () => {
    expect(describeFailure(new TypeError('Failed to fetch dynamically imported module: https://x/assets/App-1.js'))).toContain('불러오지 못했어요');
    expect(describeFailure(new TypeError('Importing a module script failed.'))).toContain('불러오지 못했어요');
    expect(describeFailure('boom')).toContain('화면을 그리다가');
  });

  it('the boundary switches to the error screen and passes the error on to the memo', () => {
    const boundary = new AppErrorBoundary({ children: <p>play</p> });
    expect(renderToStaticMarkup(<>{boundary.render()}</>)).toBe('<p>play</p>');
    const error = new Error('render failed');
    boundary.state = { ...boundary.state, ...AppErrorBoundary.getDerivedStateFromError(error), componentStack: '\n at Sheet' };
    const screen = boundary.render() as ReactElement<any>;
    expect(screen.type).toBe(ErrorScreen);
    const received = vi.fn();
    const stop = onMemoRequest(received);
    screen.props.onMemo();
    stop();
    expect(received).toHaveBeenCalledWith({ error: { message: 'render failed', stack: error.stack, componentStack: '\n at Sheet' } });
  });
});

describe('backup from the error screen', () => {
  it('downloads exactly the stored text and leaves the record alone', async () => {
    const storage = storageOf(RAW);
    const onDownload = vi.fn();
    // Render through a tiny host so the hook has a renderer, then press the button from the tree.
    let tree: any = null;
    const Probe = () => { tree = ErrorScreen({ error: new Error('x'), storage, onDownload }); return tree; };
    renderToStaticMarkup(<Probe />);
    findButton(tree, '백업 받기')!.props.onClick();
    expect(onDownload).toHaveBeenCalledTimes(1);
    const file = onDownload.mock.calls[0][0];
    expect(file.content).toBe(RAW);
    expect(file.name).toMatch(/^apawthecaria_save_\d+\.json$/);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });
});
