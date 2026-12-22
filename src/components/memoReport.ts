/**
 * Builds one "메모": what the player wrote, where they tapped, what was on screen, recent errors and
 * the saved play record, so the exact moment can be reproduced. Also hands files to the share sheet.
 * Everything here only reads; nothing is uploaded and the saved record is never changed.
 */
import type { LoggedProblem } from './errorLog';

export const SAVE_KEY = 'apawthecaria_rpg_state';
/** Parts of the page that belong to the memo itself and must not describe "what was on screen". */
export const MEMO_UI = '[data-memo-ui]';
const TEXT_LIMIT = 200;
const SCREEN_TEXT_LIMIT = 3000;
const ANCESTOR_LIMIT = 4;

type Rect = { left: number; top: number; width: number; height: number };
export type ElementLike = {
  tagName?: string;
  id?: string;
  className?: unknown;
  innerText?: string;
  textContent?: string | null;
  childNodes?: ArrayLike<{ nodeType: number; textContent: string | null }>;
  parentElement?: ElementLike | null;
  getAttribute?: (name: string) => string | null;
  getBoundingClientRect?: () => Rect;
  getClientRects?: () => { length: number };
  closest?: (selector: string) => ElementLike | null;
  querySelector?: (selector: string) => ElementLike | null;
};
export type DocumentLike = {
  querySelector: (selector: string) => ElementLike | null;
  querySelectorAll: (selector: string) => ArrayLike<ElementLike>;
  getElementById?: (id: string) => ElementLike | null;
  documentElement?: ElementLike | null;
  body?: ElementLike | null;
};
export type WindowLike = {
  innerWidth?: number;
  innerHeight?: number;
  devicePixelRatio?: number;
  scrollX?: number;
  scrollY?: number;
  location?: { pathname?: string; hash?: string };
  navigator?: { userAgent?: string; language?: string };
  getComputedStyle?: (element: any) => { zoom?: string } | null;
};
export type StorageLike = { getItem: (key: string) => string | null; length?: number; key?: (index: number) => string | null };

export type ElementDescription = {
  tag: string; id: string; classes: string[]; role: string; label: string; text: string;
  box: { x: number; y: number; width: number; height: number } | null;
};
export type TappedPoint = {
  x: number; y: number; scrollX: number; scrollY: number;
  element: ElementDescription | null; ancestors: ElementDescription[];
};
export type PageSnapshot = {
  path: string;
  viewport: { width: number; height: number; devicePixelRatio: number; scrollX: number; scrollY: number };
  zoom: { html: string; body: string; root: string };
  device: { userAgent: string; language: string };
  currentTab: string;
  openDialogs: string[];
  visibleTextFrom: 'dialog' | 'main' | 'none';
  visibleText: string;
};
export type SavedRecord = { key: string; found: boolean; validJson: boolean; raw: string | null };
export type MemoScreenshot = { name: string; type: string; size: number; dataUrl?: string; attachedAsSeparateFile?: boolean };
export type MemoReport = {
  kind: 'apawthecaria-memo';
  formatVersion: 1;
  memo: string;
  time: string;
  app: { version: string; mode: string; scripts: string[] };
  page: PageSnapshot | null;
  tapped: TappedPoint | null;
  screenError: { message: string; stack?: string; componentStack?: string } | null;
  recentProblems: LoggedProblem[];
  screenshot: MemoScreenshot | null;
  otherStoredKeys: { key: string; length: number }[];
  savedRecord: SavedRecord;
};

const safe = <T,>(read: () => T, fallback: T): T => { try { return read(); } catch { return fallback; } };
const squeeze = (text: unknown, limit: number) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, limit);
const round = (value: unknown) => Math.round(Number(value) || 0);
const two = (value: number) => String(value).padStart(2, '0');

function classList(element: ElementLike): string[] {
  const raw = element.className;
  const text = typeof raw === 'string' ? raw : safe(() => element.getAttribute?.('class') ?? '', '');
  return text.split(/\s+/).filter(Boolean);
}

/** Text that sits directly in the element, not in its children; falls back to all of it for leaf-like wrappers. */
function ownText(element: ElementLike): string {
  const nodes = Array.from(element.childNodes ?? []);
  const direct = squeeze(nodes.filter(node => node.nodeType === 3).map(node => node.textContent ?? '').join(' '), TEXT_LIMIT);
  return direct || squeeze(element.innerText ?? element.textContent, TEXT_LIMIT);
}

export function describeElement(element: ElementLike | null | undefined): ElementDescription | null {
  if (!element) return null;
  return safe(() => {
    const rect = safe(() => element.getBoundingClientRect?.(), undefined);
    return {
      tag: String(element.tagName ?? '').toLowerCase(),
      id: String(element.id ?? ''),
      classes: classList(element),
      role: safe(() => element.getAttribute?.('role') ?? '', ''),
      label: squeeze(safe(() => element.getAttribute?.('aria-label') ?? '', ''), TEXT_LIMIT),
      text: ownText(element),
      box: rect ? { x: round(rect.left), y: round(rect.top), width: round(rect.width), height: round(rect.height) } : null,
    };
  }, null);
}

export function describeTap(element: ElementLike | null | undefined, point: { x: number; y: number; scrollX: number; scrollY: number }): TappedPoint {
  const ancestors: ElementDescription[] = [];
  let parent = safe(() => element?.parentElement ?? null, null);
  while (parent && ancestors.length < ANCESTOR_LIMIT) {
    const described = describeElement(parent);
    if (described) ancestors.push(described);
    parent = safe(() => parent?.parentElement ?? null, null);
  }
  return { x: round(point.x), y: round(point.y), scrollX: round(point.scrollX), scrollY: round(point.scrollY), element: describeElement(element), ancestors };
}

const partOfMemo = (element: ElementLike) => Boolean(safe(() => element.closest?.(MEMO_UI), null));
const shown = (element: ElementLike) => safe(() => !element.getClientRects || element.getClientRects().length > 0, true);

function dialogTitle(dialog: ElementLike, doc: DocumentLike): string {
  const label = squeeze(safe(() => dialog.getAttribute?.('aria-label'), ''), TEXT_LIMIT);
  if (label) return label;
  const labelledBy = safe(() => dialog.getAttribute?.('aria-labelledby'), '') || '';
  const named = labelledBy && safe(() => doc.getElementById?.(labelledBy.split(/\s+/)[0]) ?? null, null);
  const heading = named || safe(() => dialog.querySelector?.('h1, h2, h3, [role=heading]') ?? null, null);
  return squeeze(heading?.innerText ?? heading?.textContent, TEXT_LIMIT) || '(제목 없는 창)';
}

/** What the player was looking at: screen size, open tab, open windows and the words on screen. */
export function snapshotPage(doc: DocumentLike, win: WindowLike): PageSnapshot {
  const zoomOf = (element: ElementLike | null | undefined) => safe(() => (element && win.getComputedStyle?.(element)?.zoom) || '', '');
  const dialogs = safe(() => Array.from(doc.querySelectorAll('[role=dialog], [role=alertdialog]')), [] as ElementLike[])
    .filter(dialog => !partOfMemo(dialog) && shown(dialog));
  const tab = safe(() => Array.from(doc.querySelectorAll('[aria-current]')), [] as ElementLike[])
    .find(item => !partOfMemo(item) && shown(item) && safe(() => item.getAttribute?.('aria-current'), 'false') !== 'false');
  const topDialog = dialogs.at(-1);
  const main = topDialog ? null : safe(() => doc.querySelector('#field-main') ?? doc.querySelector('main') ?? doc.querySelector('#root'), null);
  const source = topDialog ?? main;
  return {
    // The path and the part after # only: anything after ? may hold private values.
    path: `${win.location?.pathname ?? ''}${win.location?.hash ?? ''}`,
    viewport: {
      width: round(win.innerWidth), height: round(win.innerHeight), devicePixelRatio: Number(win.devicePixelRatio) || 1,
      scrollX: round(win.scrollX), scrollY: round(win.scrollY),
    },
    zoom: { html: zoomOf(doc.documentElement), body: zoomOf(doc.body), root: zoomOf(safe(() => doc.querySelector('#root'), null)) },
    device: { userAgent: String(win.navigator?.userAgent ?? ''), language: String(win.navigator?.language ?? '') },
    currentTab: tab ? squeeze(safe(() => tab.getAttribute?.('aria-label'), '') || tab.innerText || tab.textContent, TEXT_LIMIT) : '',
    openDialogs: dialogs.map(dialog => dialogTitle(dialog, doc)),
    visibleTextFrom: topDialog ? 'dialog' : main ? 'main' : 'none',
    visibleText: String(source?.innerText ?? source?.textContent ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, SCREEN_TEXT_LIMIT),
  };
}

/** The saved play record exactly as stored. Broken or missing records are reported, never thrown. */
export function readSavedRecord(storage: StorageLike | null | undefined): SavedRecord {
  const raw = safe(() => storage?.getItem(SAVE_KEY) ?? null, null);
  const validJson = raw !== null && safe(() => { JSON.parse(raw); return true; }, false);
  return { key: SAVE_KEY, found: raw !== null, validJson, raw };
}

function otherStoredKeys(storage: StorageLike | null | undefined) {
  return safe(() => {
    const keys: { key: string; length: number }[] = [];
    for (let index = 0; index < (storage?.length ?? 0); index += 1) {
      const key = storage?.key?.(index);
      // Names and sizes only: other entries are not needed to reproduce the play record.
      if (key && key !== SAVE_KEY) keys.push({ key, length: (storage?.getItem(key) ?? '').length });
    }
    return keys;
  }, []);
}

export type MemoInput = {
  memo?: string;
  now?: Date;
  app?: { version?: string; mode?: string; scripts?: string[] };
  page?: PageSnapshot | null;
  tapped?: TappedPoint | null;
  screenError?: MemoReport['screenError'];
  problems?: LoggedProblem[];
  screenshot?: MemoScreenshot | null;
  storage?: StorageLike | null;
};

export function buildMemoReport(input: MemoInput): MemoReport {
  return {
    kind: 'apawthecaria-memo',
    formatVersion: 1,
    memo: String(input.memo ?? '').trim(),
    time: (input.now ?? new Date()).toISOString(),
    app: { version: input.app?.version ?? '', mode: input.app?.mode ?? '', scripts: input.app?.scripts ?? [] },
    page: input.page ?? null,
    tapped: input.tapped ?? null,
    screenError: input.screenError ?? null,
    recentProblems: input.problems ?? [],
    screenshot: input.screenshot ?? null,
    otherStoredKeys: otherStoredKeys(input.storage),
    savedRecord: readSavedRecord(input.storage),
  };
}

export const fileStamp = (date: Date) => `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
export const memoFileName = (date: Date) => `apawthecaria-memo-${fileStamp(date)}.json`;

/**
 * The backup the error screen offers: the stored record byte for byte, named like the app's own
 * "기록 내보내기" so the app's "기록 불러오기" can read it back.
 */
export function buildBackupFile(storage: StorageLike | null | undefined, now = Date.now()): { name: string; text: string } | null {
  const { raw } = readSavedRecord(storage);
  return raw ? { name: `apawthecaria_save_${now}.json`, text: raw } : null;
}

export type OutgoingFile = { name: string; type: string; content: string | Blob };
export type Delivery = {
  /** True when the phone can hand exactly these files to its share sheet. */
  canShare: (files: OutgoingFile[]) => boolean;
  share: (files: OutgoingFile[]) => Promise<void>;
  download: (file: OutgoingFile) => void;
};
export type MemoImage = { name: string; type: string; size: number; blob: Blob; dataUrl: string };

export type DeliveryResult = 'shared' | 'cancelled' | 'downloaded';

/**
 * Shares the files when the device can; otherwise downloads the one file from `single`.
 * A cancelled share is not treated as a failure.
 */
export async function deliver(files: OutgoingFile[], single: () => OutgoingFile, delivery: Delivery): Promise<DeliveryResult> {
  // Some phones only pass plain text files to the share sheet, so the same content is offered as .txt next.
  const asText: OutgoingFile[] = [{ ...files[0], name: files[0].name.replace(/\.json$/, '.txt'), type: 'text/plain' }, ...files.slice(1)];
  for (const offer of [files, asText]) {
    if (!safe(() => delivery.canShare(offer), false)) continue;
    try {
      await delivery.share(offer);
      return 'shared';
    } catch (error) {
      if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
      break;
    }
  }
  delivery.download(single());
  return 'downloaded';
}

/** Hands over a single memo: the picture goes beside it when sharing, and inside it when downloading. */
export function sendMemo(report: MemoReport, image: MemoImage | null, delivery: Delivery): Promise<DeliveryResult> {
  const about = image && { name: image.name, type: image.type, size: image.size };
  const file = (screenshot: MemoScreenshot | null): OutgoingFile => ({
    name: memoFileName(new Date(report.time)), type: 'application/json', content: JSON.stringify({ ...report, screenshot }, null, 2),
  });
  const shared = [file(about && { ...about, attachedAsSeparateFile: true })];
  if (image) shared.push({ name: image.name, type: image.type, content: image.blob });
  return deliver(shared, () => file(about && { ...about, dataUrl: image!.dataUrl }), delivery);
}
