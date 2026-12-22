/**
 * Memos pile up on the device and are handed over all at once. Only the memo store is ever written;
 * the play record is copied into each memo when it is left and is never changed.
 */
import { deliver, fileStamp, sendMemo, type Delivery, type DeliveryResult, type MemoImage, type MemoReport } from './memoReport';
import type { MemoStore } from './memoStore';

export type LeftMemo =
  | { kept: 'device'; count: number | null }
  /** The device could not keep it, so this one memo went out as a file at once. */
  | { kept: 'file'; delivery: DeliveryResult };

const makeId = (report: MemoReport) => `${report.time}-${Math.random().toString(36).slice(2, 10)}`;

/** `report` carries the picture inside; `image` is the same picture, needed only for the file fallback. */
export async function leaveMemo(report: MemoReport, image: MemoImage | null, store: MemoStore, delivery: Delivery): Promise<LeftMemo> {
  try {
    await store.add({ id: makeId(report), report });
  } catch {
    return { kept: 'file', delivery: await sendMemo(report, image, delivery) };
  }
  return { kept: 'device', count: await store.count().catch(() => null) };
}

export const pileFileName = (date: Date) => `apawthecaria-memos-${fileStamp(date)}.json`;

/** One file with every stored memo. `ids` names exactly the memos inside it, for clearing them later. */
export async function exportPile(store: MemoStore, delivery: Delivery, app: MemoReport['app'], now = new Date()): Promise<{ result: DeliveryResult | 'empty'; ids: string[] }> {
  const memos = (await store.list()).sort((a, b) => a.report.time.localeCompare(b.report.time));
  if (!memos.length) return { result: 'empty', ids: [] };
  const content = JSON.stringify({ exportedAt: now.toISOString(), app, count: memos.length, memos: memos.map(memo => memo.report) }, null, 2);
  const file = { name: pileFileName(now), type: 'application/json', content };
  return { result: await deliver([file], () => file, delivery), ids: memos.map(memo => memo.id) };
}

/** Removes only the memos named; returns how many are left. */
export async function clearExported(store: MemoStore, ids: string[]): Promise<number> {
  await store.remove(ids);
  return store.count();
}
