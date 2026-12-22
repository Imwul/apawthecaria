/** Where memos pile up: on this device, in a database of their own, apart from the play record. */
import type { MemoReport } from './memoReport';

export type StoredMemo = { id: string; report: MemoReport };
/** Every method rejects when the device refuses, so the caller can tell the player and use a file instead. */
export type MemoStore = {
  list: () => Promise<StoredMemo[]>;
  add: (memo: StoredMemo) => Promise<void>;
  remove: (ids: string[]) => Promise<void>;
  count: () => Promise<number>;
};

const DATABASE = 'apawthecaria-memos';
const TABLE = 'memos';
/** Some private windows never answer at all; waiting forever would swallow the memo. */
const OPEN_LIMIT_MS = 3000;
const WORK_LIMIT_MS = 10000;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    let over = false;
    const fail = (reason: unknown) => { over = true; clearTimeout(timer); reject(reason); };
    const timer = setTimeout(() => fail(new Error('memo database did not open')), OPEN_LIMIT_MS);
    request.onupgradeneeded = () => { request.result.createObjectStore(TABLE, { keyPath: 'id' }); };
    request.onsuccess = () => {
      if (over) { request.result.close(); return; }
      clearTimeout(timer);
      resolve(request.result);
    };
    request.onerror = () => fail(request.error);
    request.onblocked = () => fail(new Error('memo database is blocked'));
  });
}

/** Resolves only once the change is really stored (transaction complete), not when it was merely asked for. */
async function run<T>(mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T> | undefined): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(TABLE, mode);
      const timer = setTimeout(() => { reject(new Error('memo database did not answer')); try { transaction.abort(); } catch { /* already over */ } }, WORK_LIMIT_MS);
      const request = work(transaction.objectStore(TABLE));
      transaction.oncomplete = () => { clearTimeout(timer); resolve(request?.result as T); };
      transaction.onabort = () => { clearTimeout(timer); reject(transaction.error); };
    });
  } finally {
    database.close();
  }
}

export const deviceMemoStore: MemoStore = {
  list: () => run<StoredMemo[]>('readonly', table => table.getAll()),
  add: async memo => { await run('readwrite', table => table.add(memo)); },
  remove: ids => run<void>('readwrite', table => { ids.forEach(id => table.delete(id)); return undefined; }),
  count: () => run<number>('readonly', table => table.count()),
};
