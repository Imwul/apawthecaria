import { describe, expect, it, vi } from 'vitest';
import { clearExported, exportPile, leaveMemo, pileFileName } from './memoPile';
import { buildMemoReport, SAVE_KEY, type Delivery, type OutgoingFile, type StorageLike } from './memoReport';
import type { MemoStore, StoredMemo } from './memoStore';

const RAW = '{"bio":{"name":"시드13"},  "journals":["첫 장"]}';
const at = (second: number) => new Date(2026, 11, 23, 10, 0, second);
const image = { name: 'shot.png', type: 'image/png', size: 3, blob: new Blob(['abc'], { type: 'image/png' }), dataUrl: 'data:image/png;base64,YWJj' };

/** localStorage stand-in that records every attempt to change it. */
function playStorage(raw = RAW) {
  const writes: string[] = [];
  const values: Record<string, string> = { [SAVE_KEY]: raw };
  const storage: StorageLike & { setItem: (key: string, value: string) => void; removeItem: (key: string) => void } = {
    getItem: key => values[key] ?? null, length: 1, key: () => SAVE_KEY,
    setItem: key => { writes.push(key); }, removeItem: key => { writes.push(key); },
  };
  return { storage, writes, values };
}
function memoryStore(over: Partial<MemoStore> = {}) {
  const rows = new Map<string, StoredMemo>();
  const store: MemoStore = {
    add: async memo => { rows.set(memo.id, structuredClone(memo)); },
    // Handed back newest first on purpose: the order of the file must not depend on the store.
    list: async () => [...rows.values()].reverse(),
    remove: async ids => { ids.forEach(id => rows.delete(id)); },
    count: async () => rows.size,
    ...over,
  };
  return { store, rows };
}
function fakeDelivery(over: Partial<Delivery> = {}) {
  const downloaded: OutgoingFile[] = [];
  const delivery: Delivery = { canShare: () => false, share: vi.fn(async () => {}), download: file => { downloaded.push(file); }, ...over };
  return { delivery, downloaded };
}
const report = (memo: string, second: number, storage: StorageLike | null = playStorage().storage, screenshot: { name: string; type: string; size: number; dataUrl: string } | null = null) =>
  buildMemoReport({ memo, now: at(second), storage, screenshot });
const broken = async () => { throw new Error('QuotaExceededError'); };

describe('leaving a memo on the device', () => {
  it('adds to the pile without sharing or downloading, and counts up', async () => {
    const { store, rows } = memoryStore();
    const { delivery, downloaded } = fakeDelivery({ canShare: () => true });
    const first = report('하나', 1);
    expect(await leaveMemo(first, null, store, delivery)).toEqual({ kept: 'device', count: 1 });
    expect(await leaveMemo(report('둘', 2), null, store, delivery)).toEqual({ kept: 'device', count: 2 });
    expect([...rows.values()][0].report).toEqual(first);
    expect(delivery.share).not.toHaveBeenCalled();
    expect(downloaded).toEqual([]);
  });

  it('keeps both memos when two are left at the same moment', async () => {
    const { store } = memoryStore();
    const { delivery } = fakeDelivery();
    await leaveMemo(report('하나', 1), null, store, delivery);
    expect(await leaveMemo(report('둘', 1), null, store, delivery)).toEqual({ kept: 'device', count: 2 });
  });

  it('still says the memo was kept when only the counting fails', async () => {
    const { delivery, downloaded } = fakeDelivery();
    expect(await leaveMemo(report('하나', 1), null, memoryStore({ count: broken }).store, delivery)).toEqual({ kept: 'device', count: null });
    expect(downloaded).toEqual([]);
  });

  it('hands over that one memo as a file when the device cannot keep it, and says so', async () => {
    const { store } = memoryStore({ add: broken });
    const { delivery, downloaded } = fakeDelivery();
    expect(await leaveMemo(report('하나', 1, undefined, image), image, store, delivery)).toEqual({ kept: 'file', delivery: 'downloaded' });
    expect(downloaded.map(file => file.name)).toEqual(['apawthecaria-memo-20261223-100001.json']);
    expect(JSON.parse(downloaded[0].content as string)).toMatchObject({ memo: '하나', savedRecord: { raw: RAW }, screenshot: { dataUrl: image.dataUrl } });
    const cancelled = fakeDelivery({ canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
    expect(await leaveMemo(report('하나', 1), null, store, cancelled.delivery)).toEqual({ kept: 'file', delivery: 'cancelled' });
  });
});

describe('handing over the pile', () => {
  const app = { version: '1.0.0', mode: 'test', scripts: [] };

  it('puts every memo in time order into one file, each with its own play record and picture', async () => {
    const { store } = memoryStore();
    const { delivery, downloaded } = fakeDelivery();
    await leaveMemo(report('둘', 2, playStorage('{"calendarDays":2}').storage, image), image, store, delivery);
    await leaveMemo(report('하나', 1, playStorage('{"calendarDays":1}').storage), null, store, delivery);
    await leaveMemo(report('셋', 3, playStorage('{"calendarDays":3}').storage), null, store, delivery);
    const result = await exportPile(store, delivery, app, at(9));
    expect(result.result).toBe('downloaded');
    expect(result.ids).toHaveLength(3);
    expect(downloaded).toHaveLength(1);
    expect(downloaded[0].name).toBe('apawthecaria-memos-20261223-100009.json');
    const file = JSON.parse(downloaded[0].content as string);
    expect(Object.keys(file)).toEqual(['exportedAt', 'app', 'count', 'memos']);
    expect(file).toMatchObject({ exportedAt: at(9).toISOString(), app, count: 3 });
    expect(file.memos.map((memo: any) => memo.memo)).toEqual(['하나', '둘', '셋']);
    expect(file.memos.map((memo: any) => JSON.parse(memo.savedRecord.raw).calendarDays)).toEqual([1, 2, 3]);
    expect(file.memos[1].screenshot.dataUrl).toBe(image.dataUrl);
    expect(await store.count()).toBe(3);
  });

  it('shares one file, falls back to .txt, and leaves the pile alone when cancelled', async () => {
    const { store } = memoryStore();
    await leaveMemo(report('하나', 1, undefined, image), image, store, fakeDelivery().delivery);
    const share = vi.fn(async (_files: OutgoingFile[]) => {});
    expect((await exportPile(store, fakeDelivery({ canShare: files => files[0].type === 'text/plain', share }).delivery, app, at(9))).result).toBe('shared');
    expect(share.mock.calls[0][0].map(file => file.name)).toEqual(['apawthecaria-memos-20261223-100009.txt']);
    const cancel = fakeDelivery({ canShare: () => true, share: async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); } });
    expect((await exportPile(store, cancel.delivery, app, at(9))).result).toBe('cancelled');
    expect(await store.count()).toBe(1);
  });

  it('makes no file when nothing is stored', async () => {
    const { delivery, downloaded } = fakeDelivery();
    expect(await exportPile(memoryStore().store, delivery, app, at(9))).toEqual({ result: 'empty', ids: [] });
    expect(downloaded).toEqual([]);
  });

  it('clears only the memos that were in the file', async () => {
    const { store } = memoryStore();
    const { delivery } = fakeDelivery();
    await leaveMemo(report('하나', 1), null, store, delivery);
    await leaveMemo(report('둘', 2), null, store, delivery);
    const { ids } = await exportPile(store, delivery, app, at(9));
    await leaveMemo(report('나중', 10), null, store, delivery);
    expect(await clearExported(store, ids)).toBe(1);
    expect((await store.list()).map(item => item.report.memo)).toEqual(['나중']);
  });

  it('never writes to the play record along the whole way, even when the store fails', async () => {
    const play = playStorage();
    vi.stubGlobal('localStorage', play.storage);
    try {
      const { store } = memoryStore();
      const { delivery } = fakeDelivery();
      await leaveMemo(report('하나', 1, play.storage), null, store, delivery);
      const { ids } = await exportPile(store, delivery, app, at(9));
      await clearExported(store, ids);
      await leaveMemo(report('둘', 2, play.storage), null, memoryStore({ add: broken }).store, delivery);
    } finally { vi.unstubAllGlobals(); }
    expect(play.writes).toEqual([]);
    expect(play.values).toEqual({ [SAVE_KEY]: RAW });
  });

  it('names the file by local date and time', () => {
    expect(pileFileName(new Date(2026, 11, 3, 9, 5, 7))).toBe('apawthecaria-memos-20261203-090507.json');
  });
});
