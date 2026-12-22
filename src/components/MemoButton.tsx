import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import FocusDialog from './FocusDialog';
import { recentProblems } from './errorLog';
import { appInfo, browserDelivery } from './memoDelivery';
import { clearExported, exportPile, leaveMemo } from './memoPile';
import { buildMemoReport, describeTap, MEMO_UI, snapshotPage, type MemoImage, type PageSnapshot, type TappedPoint } from './memoReport';
import { onMemoRequest, type MemoRequest } from './memoSignal';
import { deviceMemoStore } from './memoStore';

type Step = 'closed' | 'pick' | 'form' | 'done' | 'pile';
type Mark = { left: number; top: number; low: boolean };

const insideMemo = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest(MEMO_UI));
/** From 1900px the whole page is enlarged; positions measured on screen are divided back by that factor. */
const pageZoom = () => Number(getComputedStyle(document.documentElement).zoom) || 1;
const storage = () => { try { return window.localStorage; } catch { return null; } };

/**
 * "메모": the player taps the odd spot, writes one line if they like, and the memo stays on this device
 * with the screen state and the play record. "모아서 내보내기" hands the whole pile over as one file.
 * Nothing is uploaded by the app.
 */
export default function MemoButton() {
  const [step, setStep] = useState<Step>('closed');
  const [page, setPage] = useState<PageSnapshot | null>(null);
  const [tapped, setTapped] = useState<TappedPoint | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [screenError, setScreenError] = useState<MemoRequest['error'] | null>(null);
  const [text, setText] = useState('');
  const [image, setImage] = useState<MemoImage | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [stored, setStored] = useState(0);
  /** The memos inside the file that was just handed over; only these may be cleared. */
  const [exported, setExported] = useState<string[] | null>(null);
  const [pileStatus, setPileStatus] = useState('');
  const tabRef = useRef<HTMLButtonElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const begin = useCallback((request: MemoRequest = {}) => {
    // Read the screen before any part of the memo is drawn over it.
    setPage(snapshotPage(document, window));
    setTapped(null); setMark(null); setText(''); setImage(null); setStatus('');
    setExported(null); setPileStatus('');
    deviceMemoStore.count().then(setStored, () => setStored(0));
    setScreenError(request.error ?? null);
    setStep(request.error ? 'form' : 'pick');
  }, []);
  const close = useCallback(() => setStep('closed'), []);

  useEffect(() => onMemoRequest(begin), [begin]);

  // The app's own windows switch off everything beside them. The memo must stay reachable there too.
  useEffect(() => {
    const host = tabRef.current?.closest<HTMLElement>(MEMO_UI) ?? pickRef.current?.closest<HTMLElement>(MEMO_UI);
    if (!host) return;
    const keepOn = () => { if (host.inert) host.inert = false; };
    keepOn();
    const observer = new MutationObserver(keepOn);
    observer.observe(host, { attributes: true, attributeFilter: ['inert'] });
    return () => observer.disconnect();
  }, [step]);

  // While choosing a spot, the next tap belongs to the memo and never reaches the game.
  useEffect(() => {
    if (step !== 'pick') return;
    pickRef.current?.focus({ preventScroll: true });
    const quiet = (event: Event) => { if (!insideMemo(event.target)) event.stopImmediatePropagation(); };
    const block = (event: Event) => { if (!insideMemo(event.target)) { event.preventDefault(); event.stopImmediatePropagation(); } };
    const choose = (event: MouseEvent) => {
      if (insideMemo(event.target)) return;
      block(event);
      const zoom = pageZoom();
      setTapped(describeTap(event.target instanceof Element ? event.target : null, { x: event.clientX, y: event.clientY, scrollX: window.scrollX, scrollY: window.scrollY }));
      setMark({ left: event.clientX / zoom, top: event.clientY / zoom, low: event.clientY > window.innerHeight / 2 });
      setStep('form');
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.isComposing) { block(event); close(); } };
    const options = { capture: true };
    // Touch and pointer starts are only hidden from the game (not cancelled) so the page can still be scrolled.
    const quietEvents = ['pointerdown', 'pointerup', 'touchstart', 'touchend'];
    const blockedEvents = ['mousedown', 'mouseup', 'dblclick', 'auxclick'];
    quietEvents.forEach(type => window.addEventListener(type, quiet, { capture: true, passive: true }));
    blockedEvents.forEach(type => window.addEventListener(type, block, options));
    window.addEventListener('click', choose, options);
    window.addEventListener('keydown', escape, options);
    return () => {
      quietEvents.forEach(type => window.removeEventListener(type, quiet, options));
      blockedEvents.forEach(type => window.removeEventListener(type, block, options));
      window.removeEventListener('click', choose, options);
      window.removeEventListener('keydown', escape, options);
    };
  }, [step, close]);

  // Closing hands focus back to the 메모 button, unless one of the app's windows is waiting for it.
  useEffect(() => {
    if (step !== 'closed') { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const appWindowOpen = Array.from(document.querySelectorAll('[aria-modal="true"]')).some(node => !insideMemo(node));
    if (!appWindowOpen) tabRef.current?.focus({ preventScroll: true });
  }, [step]);

  // A pressed button may disappear with the step it belonged to; keep the keyboard inside the sheet.
  useEffect(() => {
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('.memo-sheet')?.focus({ preventScroll: true });
  }, [step, exported, stored]);

  const attach = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    // Read now, not when leaving the memo, so an unreadable picture is noticed while it can still be changed.
    const reader = new FileReader();
    reader.onload = () => { setImage({ name: file.name || 'screenshot.png', type: file.type || 'image/png', size: file.size, blob: file, dataUrl: String(reader.result) }); setStatus(''); };
    reader.onerror = () => setStatus('사진을 읽지 못했어요. 사진 없이 남기거나 다시 골라 주세요.');
    reader.readAsDataURL(file);
  };

  const leave = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const screenshot = image && { name: image.name, type: image.type, size: image.size, dataUrl: image.dataUrl };
      const report = buildMemoReport({ memo: text, now: new Date(), app: appInfo(), page, tapped, screenError, problems: recentProblems(), screenshot, storage: storage() });
      const left = await leaveMemo(report, image, deviceMemoStore, browserDelivery);
      if (left.kept === 'device') {
        setStatus(`메모를 이 기기에 남겼어요.${left.count ? ` 쌓인 메모 ${left.count}개.` : ''}`);
      } else if (left.delivery === 'cancelled') {
        setStatus('이 기기에 메모를 쌓아 두지 못했어요. 아직 남지 않았으니, 남기기를 다시 눌러 파일로 받아 주세요.');
        return;
      } else {
        setStatus(`이 기기에 메모를 쌓아 두지 못해서, 이번 메모는 파일로 ${left.delivery === 'shared' ? '넘겼어요' : '받아 두었어요'}. 그 파일을 Claude 대화에 올려 주세요.`);
      }
      setStep('done');
    } catch {
      setStatus('메모를 남기지 못했어요. 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const handOver = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { result, ids } = await exportPile(deviceMemoStore, browserDelivery, appInfo());
      if (result === 'empty') { setStored(0); setPileStatus('쌓인 메모가 없어요.'); return; }
      setStored(ids.length);
      if (result === 'cancelled') { setPileStatus('아직 내보내지 않았어요. 메모는 그대로 있어요.'); return; }
      setPileStatus(`메모 ${ids.length}개를 파일 하나로 ${result === 'shared' ? '넘겼어요' : '받아 두었어요'}. 그 파일을 Claude 대화에 올린 뒤에 비워 주세요.`);
      setExported(ids);
    } catch {
      setPileStatus('메모를 내보내지 못했어요. 메모는 그대로 있으니 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (busy || !exported) return;
    setBusy(true);
    try {
      setStored(await clearExported(deviceMemoStore, exported));
      setPileStatus(`내보낸 메모 ${exported.length}개를 비웠어요.`);
      setExported(null);
    } catch {
      setPileStatus('메모를 비우지 못했어요. 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const tappedWords = tapped?.element?.text || tapped?.element?.label || '';
  const where = screenError ? '화면이 멈춘 상황을 함께 담아요.'
    : !tapped ? '곳을 고르지 않았어요. 화면 전체 상황만 담아요.'
    : tappedWords ? `누른 곳: “${tappedWords.slice(0, 24)}${tappedWords.length > 24 ? '…' : ''}”` : '누른 곳을 표시했어요.';

  const note = <p className="memo-sheet__note">메모는 이 기기에만 남고 어디로도 보내지지 않아요. 고칠 때 ‘모아서 내보내기’를 한 번 누르고, 나온 파일 하나(플레이 기록과 일지 포함)를 Claude 대화에 올려 주세요.</p>;
  const pile = (stored > 0 || pileStatus) && <div className="memo-pile">
    {pileStatus && <p className="memo-sheet__status" role="status">{pileStatus}</p>}
    {exported ? <div className="memo-sheet__actions">
      <button type="button" className="memo-plain" disabled={busy} onClick={clear}>내보낸 메모 비우기</button>
      <button type="button" className="memo-plain" disabled={busy} onClick={() => { setExported(null); setPileStatus(''); }}>그대로 두기</button>
    </div> : stored > 0 && <p className="memo-pile__line">
      <span>쌓인 메모 {stored}개</span>
      <button type="button" className="memo-plain memo-sheet__small" disabled={busy} onClick={handOver}>모아서 내보내기</button>
    </p>}
  </div>;

  return <>
    {step === 'closed' && <button ref={tabRef} type="button" className="memo-tab" onClick={() => begin()} aria-label="메모 남기기: 이상한 곳 알리기">메모</button>}

    {mark && (step === 'form' || step === 'done') && <span className="memo-marker" aria-hidden="true" style={{ left: mark.left, top: mark.top }} />}

    {step === 'pick' && <div ref={pickRef} className="memo-pick" role="group" aria-label="메모" tabIndex={-1}>
      <p className="memo-pick__ask" role="status">이상한 곳을 눌러 주세요</p>
      <button type="button" className="memo-plain" onClick={() => setStep('form')}>건너뛰기</button>
      <button type="button" className="memo-plain" onClick={close}>그만두기</button>
      {stored > 0 && <button type="button" className="memo-plain memo-pick__pile" onClick={() => setStep('pile')}>쌓인 메모 {stored}개 보기</button>}
    </div>}

    {(step === 'form' || step === 'done' || step === 'pile') && <FocusDialog label={step === 'pile' ? '쌓인 메모' : '메모 남기기'} className={`memo-sheet${mark?.low ? ' memo-sheet--top' : ''}`} onEscape={close}>
      <h2 className="memo-sheet__title">{step === 'pile' ? '쌓인 메모' : '메모 남기기'}</h2>
      {step === 'form' && <form className="memo-sheet__form" onSubmit={leave}>
        <p className="memo-sheet__where">
          <span>{where}</span>
          {!screenError && <button type="button" className="memo-plain memo-sheet__small" onClick={() => { setMark(null); setTapped(null); setStep('pick'); }}>{tapped ? '다시 고르기' : '곳 고르기'}</button>}
        </p>
        <label className="memo-sheet__label" htmlFor="memo-text">무엇이 이상한가요? <small>안 적어도 돼요</small></label>
        <input id="memo-text" type="text" value={text} onChange={event => setText(event.target.value)} maxLength={300} autoComplete="off" enterKeyHint="done" />
        <div className="memo-sheet__shot">
          <label className="folio-file-control memo-sheet__small">
            {image ? '다른 사진으로 바꾸기' : '스크린샷 붙이기'}
            <input type="file" accept="image/*" aria-label="스크린샷 붙이기" onChange={attach} />
          </label>
          {image && <span className="memo-sheet__file">{image.name}</span>}
          {image && <button type="button" className="memo-plain memo-sheet__small" onClick={() => setImage(null)}>사진 빼기</button>}
        </div>
        {note}
        <div className="memo-sheet__actions">
          <button type="submit" className="memo-primary" disabled={busy}>남기기</button>
          <button type="button" className="memo-plain" onClick={close}>닫기</button>
        </div>
        <p className="memo-sheet__status" role="status">{status}</p>
      </form>}
      {step === 'form' && pile}
      {step === 'done' && <div className="memo-sheet__form">
        <p className="memo-sheet__status" role="status">{status}</p>
        <div className="memo-sheet__actions"><button type="button" className="memo-primary" onClick={close}>닫기</button></div>
      </div>}
      {step === 'pile' && <div className="memo-sheet__form">
        {note}
        {pile}
        <div className="memo-sheet__actions"><button type="button" className="memo-plain" onClick={close}>닫기</button></div>
      </div>}
    </FocusDialog>}
  </>;
}
