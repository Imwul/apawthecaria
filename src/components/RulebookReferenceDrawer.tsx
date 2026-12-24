import { useEffect, useMemo, useRef, useState } from 'react';
import { categoryOf, readableReference, searchReadableReferences, shownReference } from '../rulebook/readingPresentation';
import { selectRulebookSource } from '../rulebook/sourceSelection';
import type { RulebookReferenceEntry, RulebookReferenceRequest } from '../rulebook/types';
import ReaderGuide from './ReaderGuide';
import RuleReading from './RuleReading';
import RulebookSourceText from './RulebookSourceText';
import { useDialogFocus } from './useDialogFocus';

/** What the link asked for: one entry, or what its words lead to, or at least its page. */
const candidatesFor = (request: RulebookReferenceRequest): RulebookReferenceEntry[] => {
  const asked = request.entryId ? shownReference(request.entryId) : undefined;
  if (asked) return [asked];
  const found = request.query ? searchReadableReferences(request.query) : [];
  return (found.length ? found : searchReadableReferences(`p.${request.page || 6}`)).slice(0, 24);
};

const nameOf = (entry: RulebookReferenceEntry) => readableReference(entry).title;

export default function RulebookReferenceDrawer({ request, onClose }: { request: RulebookReferenceRequest; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useDialogFocus<HTMLElement>(onClose);
  const candidates = useMemo(() => candidatesFor(request), [request]);
  const initialId = candidates[0]?.id || '';
  const [trail, setTrail] = useState<{ ids: string[]; index: number }>(() => initialId ? { ids: [initialId], index: 0 } : { ids: [], index: -1 });
  const activeId = trail.index >= 0 ? trail.ids[trail.index] : '';
  const active = shownReference(activeId) || candidates[0] || null;
  const source = selectRulebookSource(active, request.page, trail.index);
  const page = source.page;

  const openEntry = (id: string) => setTrail(current => {
    const prefix = current.ids.slice(0, current.index + 1);
    if (prefix[prefix.length - 1] === id) return current;
    const ids = [...prefix, id];
    return { ids, index: ids.length - 1 };
  });

  const moveInTrail = (offset: number) => setTrail(current => ({
    ...current,
    index: Math.max(0, Math.min(current.ids.length - 1, current.index + offset))
  }));

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const locksPageScroll = window.matchMedia('(max-width: 820px)').matches;
    if (locksPageScroll) document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      if (locksPageScroll) document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="rulebook-drawer-backdrop" role="presentation" onMouseDown={event => { if (event.currentTarget === event.target) onClose(); }}>
      <aside ref={dialogRef} tabIndex={-1} className="rulebook-drawer" role="dialog" aria-modal="true" aria-labelledby="rulebook-drawer-title">
        <header><div>{active && <span className="document-kicker">{categoryOf(active)} · p.{page}</span>}<h2 id="rulebook-drawer-title">{active ? readableReference(active).title : request.title || `룰북 p.${page}`}</h2></div><div className="rulebook-drawer__actions"><button type="button" disabled={trail.index <= 0} onClick={() => moveInTrail(-1)} aria-label="이전 참고 기록">←</button><button type="button" disabled={trail.index >= trail.ids.length - 1} onClick={() => moveInTrail(1)} aria-label="다음 참고 기록">→</button><button ref={closeRef} type="button" onClick={onClose}>닫고 돌아가기</button></div></header>
        {candidates.length > 1 && <nav className="rules-page__near" aria-label="함께 찾은 것">{candidates.map(entry => {
          const name = nameOf(entry);
          const shared = candidates.some(other => other.id !== entry.id && nameOf(other) === name);
          return <button type="button" key={entry.id} aria-pressed={active?.id === entry.id} onClick={() => openEntry(entry.id)}>{name}{shared && <span>p.{entry.sourcePage}</span>}</button>;
        })}</nav>}
        {active ? <RuleReading key={active.id} entry={active} page={page} endPage={source.endPage} facts={request.context} onOpen={openEntry} />
          : <><ReaderGuide page={page} title /><RulebookSourceText page={page} endPage={source.endPage} /></>}
      </aside>
    </div>
  );
}
