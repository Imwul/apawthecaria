import { describe, expect, it, vi } from 'vitest';
import {
  buildBackupFile, buildMemoReport, describeTap, memoFileName, readSavedRecord, sendMemo, snapshotPage,
  SAVE_KEY, type Delivery, type DocumentLike, type ElementLike, type OutgoingFile, type StorageLike,
} from './memoReport';

const storageOf = (entries: Record<string, string>): StorageLike => {
  const keys = Object.keys(entries);
  return { getItem: key => (key in entries ? entries[key] : null), length: keys.length, key: index => keys[index] ?? null };
};

function element(over: Partial<ElementLike> & { attrs?: Record<string, string>; own?: string; inMemo?: boolean } = {}): ElementLike {
  const { attrs = {}, own, inMemo = false, ...rest } = over;
  return {
    tagName: 'DIV', id: '', className: '', parentElement: null,
    childNodes: own === undefined ? [] : [{ nodeType: 3, textContent: own }],
    getAttribute: name => attrs[name] ?? null,
    getBoundingClientRect: () => ({ left: 10.4, top: 20.6, width: 100, height: 40 }),
    getClientRects: () => ({ length: 1 }),
    closest: selector => (selector === '[data-memo-ui]' && inMemo ? {} : null),
    querySelector: () => null,
    ...rest,
  };
}

function fakeDocument({ dialogs = [] as ElementLike[], tabs = [] as ElementLike[], main = null as ElementLike | null } = {}): DocumentLike {
  return {
    querySelectorAll: selector => (selector.includes('role=dialog') ? dialogs : selector.includes('aria-current') ? tabs : []),
    querySelector: selector => (selector === '#field-main' ? main : null),
    documentElement: element({ tagName: 'HTML' }),
    body: element({ tagName: 'BODY' }),
  };
}

const fakeWindow = {
  innerWidth: 375, innerHeight: 812, devicePixelRatio: 3, scrollX: 0, scrollY: 240,
  location: { pathname: '/apawthecaria/', hash: '#play', search: '?token=secret' },
  navigator: { userAgent: 'test-phone', language: 'ko-KR' },
  getComputedStyle: (target: ElementLike) => ({ zoom: target.tagName === 'HTML' ? '1.12' : '1' }),
};

describe('memo report', () => {
  it('describes the tapped element and up to four ancestors', () => {
    const chain = ['MAIN', 'SECTION', 'ARTICLE', 'UL', 'LI'].reduce<ElementLike | null>(
      (parent, tagName) => element({ tagName, className: `level-${tagName.toLowerCase()}`, parentElement: parent }), null);
    const target = element({ tagName: 'BUTTON', id: 'go', className: 'action-step  action-step--primary', own: `  채집하기\n ${'가'.repeat(300)}`, attrs: { 'aria-label': '채집' }, parentElement: chain });
    const tapped = describeTap(target, { x: 120.6, y: 300.2, scrollX: 0, scrollY: 512 });
    expect(tapped).toMatchObject({ x: 121, y: 300, scrollY: 512 });
    expect(tapped.element).toMatchObject({ tag: 'button', id: 'go', classes: ['action-step', 'action-step--primary'], label: '채집', box: { x: 10, y: 21, width: 100, height: 40 } });
    expect(tapped.element!.text.startsWith('채집하기 가')).toBe(true);
    expect(tapped.element!.text).toHaveLength(200);
    expect(tapped.ancestors.map(item => item.tag)).toEqual(['li', 'ul', 'article', 'section']);
  });

  it('survives elements that cannot be measured, including SVG class names', () => {
    const broken = element({ className: { baseVal: 'icon' }, attrs: { class: 'icon icon--leaf' }, getBoundingClientRect: () => { throw new Error('gone'); }, innerText: '잎' });
    expect(describeTap(broken, { x: 1, y: 2, scrollX: 0, scrollY: 0 }).element).toMatchObject({ classes: ['icon', 'icon--leaf'], text: '잎', box: null });
    expect(describeTap(null, { x: 1, y: 2, scrollX: 0, scrollY: 0 })).toMatchObject({ element: null, ancestors: [] });
  });

  it('reads the open tab, the title of the open window and its words, ignoring the memo sheet itself', () => {
    const memoSheet = element({ attrs: { 'aria-label': '메모 남기기' }, inMemo: true, innerText: '메모' });
    const hidden = element({ attrs: { 'aria-label': '닫힌 창' }, getClientRects: () => ({ length: 0 }) });
    const first = element({ attrs: { 'aria-label': '채집 조우' }, innerText: '진흙 속 유산' });
    const top = element({ innerText: `부위 선택\n\n\n\n${'약효 '.repeat(2000)}`, querySelector: () => element({ innerText: ' 부위   선택 ' }) });
    const page = snapshotPage(fakeDocument({
      dialogs: [first, hidden, top, memoSheet],
      tabs: [element({ attrs: { 'aria-current': 'false' }, innerText: '지도' }), element({ attrs: { 'aria-current': 'page' }, innerText: '진행' })],
      main: element({ innerText: '본문' }),
    }), fakeWindow);
    expect(page.currentTab).toBe('진행');
    expect(page.openDialogs).toEqual(['채집 조우', '부위 선택']);
    expect(page.visibleTextFrom).toBe('dialog');
    expect(page.visibleText.startsWith('부위 선택\n\n약효')).toBe(true);
    expect(page.visibleText.length).toBeLessThanOrEqual(3000);
    expect(page.path).toBe('/apawthecaria/#play');
    expect(JSON.stringify(page)).not.toContain('secret');
    expect(page.viewport).toEqual({ width: 375, height: 812, devicePixelRatio: 3, scrollX: 0, scrollY: 240 });
    expect(page.zoom.html).toBe('1.12');
  });

  it('falls back to the main area when no window is open, and never throws on a hostile page', () => {
    expect(snapshotPage(fakeDocument({ main: element({ innerText: '필요한 약효부터 살펴보세요' }) }), fakeWindow))
      .toMatchObject({ openDialogs: [], visibleTextFrom: 'main', visibleText: '필요한 약효부터 살펴보세요', currentTab: '' });
    const hostile: DocumentLike = { querySelector: () => { throw new Error('x'); }, querySelectorAll: () => { throw new Error('x'); } };
    expect(snapshotPage(hostile, {})).toMatchObject({ openDialogs: [], visibleTextFrom: 'none', visibleText: '', path: '' });
  });

  it('puts memo, tap, window title, errors and the exact saved record into one report', () => {
    const raw = '{"bio":{"name":"시드13"},"journals":["첫 장"]}';
    const storage = storageOf({ [SAVE_KEY]: raw, 'apawthecaria.official-map.v1': 'x'.repeat(40) });
    const page = snapshotPage(fakeDocument({ dialogs: [element({ attrs: { 'aria-label': '채집 조우' }, innerText: '진흙 속 유산' })] }), fakeWindow);
    const report = buildMemoReport({
      memo: '  숫자가 칸 밖으로 나가요 ', now: new Date('2026-12-23T03:04:05Z'), app: { version: '1.0.0', mode: 'test', scripts: ['index-abc.js'] },
      page, tapped: describeTap(element({ tagName: 'SPAN', own: '2 2/3' }), { x: 5, y: 6, scrollX: 0, scrollY: 7 }),
      problems: [{ time: 't', kind: 'error', text: 'boom' }], storage,
      screenError: { message: 'render failed' },
    });
    expect(report).toMatchObject({
      kind: 'apawthecaria-memo', memo: '숫자가 칸 밖으로 나가요', time: '2026-12-23T03:04:05.000Z',
      app: { version: '1.0.0', scripts: ['index-abc.js'] },
      page: { openDialogs: ['채집 조우'] },
      tapped: { element: { tag: 'span', text: '2 2/3' } },
      recentProblems: [{ text: 'boom' }], screenError: { message: 'render failed' },
      savedRecord: { key: SAVE_KEY, found: true, validJson: true, raw },
      otherStoredKeys: [{ key: 'apawthecaria.official-map.v1', length: 40 }],
    });
    expect(JSON.parse(JSON.stringify(report)).savedRecord.raw).toBe(raw);
  });

  it('never throws when nothing is saved, the record is broken, or storage is blocked', () => {
    expect(buildMemoReport({ storage: storageOf({}) }).savedRecord).toEqual({ key: SAVE_KEY, found: false, validJson: false, raw: null });
    expect(buildMemoReport({ storage: storageOf({ [SAVE_KEY]: '{"bio":' }) }).savedRecord).toEqual({ key: SAVE_KEY, found: true, validJson: false, raw: '{"bio":' });
    const blocked: StorageLike = { getItem: () => { throw new Error('SecurityError'); }, get length(): number { throw new Error('SecurityError'); } };
    expect(buildMemoReport({ storage: blocked })).toMatchObject({ memo: '', page: null, tapped: null, savedRecord: { found: false, raw: null }, otherStoredKeys: [] });
    expect(readSavedRecord(null).found).toBe(false);
    expect(buildMemoReport({}).recentProblems).toEqual([]);
  });

  it('names the file by local date and time', () => {
    expect(memoFileName(new Date(2026, 11, 3, 9, 5, 7))).toBe('apawthecaria-memo-20261203-090507.json');
  });
});

describe('backup from the error screen', () => {
  it('hands back the stored text untouched, even when it is not valid JSON', () => {
    const raw = '{"bio":{"name":"시드13"},  "journals":["줄\\n바꿈"]}';
    expect(buildBackupFile(storageOf({ [SAVE_KEY]: raw }), 1234)).toEqual({ name: 'apawthecaria_save_1234.json', text: raw });
    expect(buildBackupFile(storageOf({ [SAVE_KEY]: '{broken' }), 1)?.text).toBe('{broken');
    expect(buildBackupFile(storageOf({}), 1)).toBeNull();
    expect(buildBackupFile({ getItem: () => { throw new Error('blocked'); } }, 1)).toBeNull();
  });
});

describe('sending a memo', () => {
  const image = { name: 'shot.png', type: 'image/png', size: 3, blob: new Blob(['abc'], { type: 'image/png' }), dataUrl: 'data:image/png;base64,YWJj' };
  const delivery = (over: Partial<Delivery>): Delivery & { downloaded: OutgoingFile[] } => {
    const downloaded: OutgoingFile[] = [];
    return { canShare: () => true, share: async () => {}, download: file => { downloaded.push(file); }, downloaded, ...over };
  };
  const now = new Date(2026, 11, 23, 10, 0, 0);

  it('shares the memo and the picture as two files when the phone can', async () => {
    const share = vi.fn(async (_files: OutgoingFile[]) => {});
    const target = delivery({ share });
    expect(await sendMemo(buildMemoReport({ memo: '겹쳐요', now, storage: storageOf({}) }), image, target)).toBe('shared');
    const files = share.mock.calls[0][0];
    expect(files.map(file => file.name)).toEqual(['apawthecaria-memo-20261223-100000.json', 'shot.png']);
    const report = JSON.parse(files[0].content as string);
    expect(report.memo).toBe('겹쳐요');
    expect(report.screenshot).toEqual({ name: 'shot.png', type: 'image/png', size: 3, attachedAsSeparateFile: true });
    expect(target.downloaded).toEqual([]);
  });

  it('downloads one file with the picture inside when sharing is not available or fails', async () => {
    for (const target of [delivery({ canShare: () => false }), delivery({ canShare: () => { throw new Error('no'); } }), delivery({ share: async () => { throw new Error('NotAllowed'); } })]) {
      expect(await sendMemo(buildMemoReport({ memo: 'm', now, storage: storageOf({}) }), image, target)).toBe('downloaded');
      expect(target.downloaded).toHaveLength(1);
      expect(JSON.parse(target.downloaded[0].content as string).screenshot.dataUrl).toBe(image.dataUrl);
    }
    const plain = delivery({ canShare: () => false });
    await sendMemo(buildMemoReport({ memo: 'm', now, storage: storageOf({}) }), null, plain);
    expect(JSON.parse(plain.downloaded[0].content as string).screenshot).toBeNull();
  });

  it('offers the same memo as a text file when the phone refuses the first kind', async () => {
    const share = vi.fn(async (_files: OutgoingFile[]) => {});
    const target = delivery({ canShare: files => files[0].type === 'text/plain', share });
    expect(await sendMemo(buildMemoReport({ memo: 'm', now, storage: storageOf({}) }), image, target)).toBe('shared');
    expect(share.mock.calls[0][0].map(file => file.name)).toEqual(['apawthecaria-memo-20261223-100000.txt', 'shot.png']);
    expect(JSON.parse(share.mock.calls[0][0][0].content as string).memo).toBe('m');
  });

  it('does nothing more when the player closes the share sheet', async () => {
    const target = delivery({ share: async () => { throw Object.assign(new Error('cancel'), { name: 'AbortError' }); } });
    expect(await sendMemo(buildMemoReport({ now, storage: storageOf({}) }), null, target)).toBe('cancelled');
    expect(target.downloaded).toEqual([]);
  });
});
