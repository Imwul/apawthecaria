import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RuleTag } from '../rules';
import { RULEBOOK_REFERENCE_BY_ID, RULEBOOK_REFERENCE_ENTRIES } from '../rulebook/referenceRegistry';
import { localizeRegionLabel, localizeSeasonLabel } from '../localization/gameplayKo';
import { loadPersonalRulebookState, savePersonalRulebookState } from '../rulebook/personalState';
import { categoryOf, ENTRY_CATEGORIES, readableReference, searchReadableReferences, shownReference } from '../rulebook/readingPresentation';
import { loadRulebookSource, searchRulebookPages } from '../rulebook/sourceLoader';
import type { PersonalRulebookState, RulebookReferenceEntry, RulebookSourcePage } from '../rulebook/types';
import RuleReading from './RuleReading';
import { RuleTagText, RuleTagValues } from './RuleTag';

interface AlmanackGameplayContext {
  currentRegion: string;
  currentSeason: string;
  activeAilmentId?: string;
  requirements: Array<{ tag: RuleTag; threshold: number }>;
}
/** The short ways in: what the player has at hand right now. */
type Near = '' | 'place' | 'patient' | 'bag' | 'mine';

const PAGE = 40;
const NO_PAGES: RulebookSourcePage[] = [];
const SOURCE_ID = /^source:p(\d+)$/;

/** A page of the printed book itself, which is in English. */
const sourceEntry = (page: RulebookSourcePage): RulebookReferenceEntry => ({
  id: `source:p${page.page}`,
  kind: 'source',
  title: `룰북 ${page.page}쪽`,
  summary: page.text.replace(/\s+/g, ' ').trim().slice(0, 160),
  sourcePage: page.page,
  ruleIds: [],
  runtimeStatus: 'reference-only',
  details: [],
  relatedIds: [],
  searchText: ''
});

export default function AlmanackPanel({ ownedIds = [], gameplayContext }: {
  ownedIds?: string[];
  gameplayContext: AlmanackGameplayContext;
}) {
  const { requirements, currentSeason, activeAilmentId } = gameplayContext;
  const region = gameplayContext.currentRegion === 'Barrow' ? 'Titan' : gameplayContext.currentRegion;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [near, setNear] = useState<Near>('');
  const [limit, setLimit] = useState(PAGE);
  /** The entry being read and the ones it was reached from. */
  const [trail, setTrail] = useState<string[]>([]);
  const [found, setFound] = useState<{ query: string; pages: RulebookSourcePage[] }>({ query: '', pages: NO_PAGES });
  const [markedPages, setMarkedPages] = useState<RulebookSourcePage[]>(NO_PAGES);
  const [personal, setPersonal] = useState<PersonalRulebookState>(loadPersonalRulebookState);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openId = trail[trail.length - 1];

  const keep = (next: PersonalRulebookState) => { setPersonal(next); savePersonalRulebookState(next); };

  /** Everything the player has marked or written about, under the entry it is shown as now. */
  const mine = useMemo(() => {
    const ids = [...personal.bookmarks, ...Object.keys(personal.notes), ...Object.keys(personal.houseRules),
      ...personal.consultations.flatMap(row => row.referenceId ? [row.referenceId] : [])];
    return new Set(ids.map(id => shownReference(id)?.id || id).filter(id => SOURCE_ID.test(id) || RULEBOOK_REFERENCE_BY_ID.has(id)));
  }, [personal]);

  useEffect(() => {
    const wanted = query.trim();
    if (wanted.length < 2) return;
    let cancelled = false;
    searchRulebookPages(wanted, 12).then(pages => { if (!cancelled) setFound({ query: wanted, pages }); }).catch(() => {});
    return () => { cancelled = true; };
  }, [query]);

  const markedPageList = [...mine].filter(id => SOURCE_ID.test(id)).join(' ');
  useEffect(() => {
    if (!markedPageList) return;
    let cancelled = false;
    const numbers = markedPageList.split(' ').map(id => Number(id.match(SOURCE_ID)![1]));
    loadRulebookSource().then(payload => { if (!cancelled) setMarkedPages(payload.pages.filter(row => numbers.includes(row.page))); }).catch(() => {});
    return () => { cancelled = true; };
  }, [markedPageList]);

  const sourcePages = useMemo(() => [...(found.query === query.trim() ? found.pages : NO_PAGES), ...markedPages], [found, markedPages, query]);
  const entryFor = useCallback((id: string): RulebookReferenceEntry | undefined => {
    const page = Number(id.match(SOURCE_ID)?.[1] || 0);
    const source = page ? sourcePages.find(row => row.page === page) : undefined;
    return source ? sourceEntry(source) : shownReference(id);
  }, [sourcePages]);

  const ingredientOf = useCallback((entry: RulebookReferenceEntry) => entry.kind === 'ingredient' ? entry
    : entry.kind === 'remedy' ? RULEBOOK_REFERENCE_BY_ID.get(entry.relatedIds.find(id => id.startsWith('ingredient:')) || '') : undefined, []);
  const growsHere = useCallback((entry: RulebookReferenceEntry) => {
    const ingredient = ingredientOf(entry);
    return Boolean(ingredient?.relatedIds.includes(`region:${region}`) && ingredient.relatedIds.includes(`season:${currentSeason}`));
  }, [currentSeason, ingredientOf, region]);
  const helpsPatient = useCallback((entry: RulebookReferenceEntry) => {
    if (entry.kind !== 'remedy') return false;
    const potency = entry.details.find(row => row.label === 'Potency')?.value || '';
    const offered = [...potency.matchAll(/\b([A-Z]{3,}) (\d+)\b/g)].map(match => ({ tag: match[1], value: Number(match[2]) }));
    return requirements.some(need => offered.some(row => row.tag === need.tag && (row.tag === 'FAIR' || row.tag === 'FOUL' || row.value >= need.threshold)));
  }, [requirements]);
  const inBag = useCallback((entry: RulebookReferenceEntry) => {
    const owner = ingredientOf(entry)?.ownerId || entry.ownerId;
    return Boolean(owner && ownedIds.includes(owner));
  }, [ingredientOf, ownedIds]);

  const wanted = query.trim();
  const rows = useMemo(() => {
    if (near === 'mine') return [...mine].flatMap(id => entryFor(id) || []);
    if (near === 'place') return searchReadableReferences('', '영약재').filter(growsHere);
    if (near === 'patient') return searchReadableReferences('', '영약재 부위').filter(helpsPatient);
    if (near === 'bag') return RULEBOOK_REFERENCE_ENTRIES.filter(entry => (entry.kind === 'ingredient' || entry.kind === 'tool') && inBag(entry));
    // Nothing asked yet: the book opens on its rules, in the order they are played.
    if (!wanted) return searchReadableReferences('', category || '규칙');
    return [...searchReadableReferences(wanted, category), ...(category || found.query !== wanted ? [] : found.pages.map(sourceEntry))];
  }, [category, entryFor, found, growsHere, helpsPatient, inBag, mine, near, wanted]);

  const nearWays: Array<{ id: Near; label: string; more?: React.ReactNode }> = [
    { id: 'place', label: '여기서 나는 영약재', more: `${localizeRegionLabel(region)} · ${localizeSeasonLabel(currentSeason)}` },
    ...(requirements.length ? [{ id: 'patient' as const, label: '환자에게 듣는 부위', more: <RuleTagValues values={requirements.map(row => ({ tag: row.tag, value: row.threshold }))} /> }] : []),
    { id: 'bag', label: '내 가방' },
    ...(mine.size ? [{ id: 'mine' as const, label: '책갈피와 메모', more: String(mine.size) }] : [])
  ];
  /** Rows of one kind do not say which kind on every line. */
  const oneKind = rows.every(row => categoryOf(row) === categoryOf(rows[0]));
  const heading = near ? nearWays.find(way => way.id === near)?.label || '' : wanted ? `‘${wanted}’ 찾은 것` : category || '규칙';

  const look = (next: { query?: string; category?: string; near?: Near }) => {
    setQuery(next.query ?? ''); setCategory(next.category ?? ''); setNear(next.near ?? ''); setLimit(PAGE); setTrail([]);
  };
  const open = (id: string) => setTrail(current => current[current.length - 1] === id ? current : [...current, id]);
  const backToList = () => {
    const pressed = trail[0];
    setTrail([]);
    window.requestAnimationFrame(() => {
      const button = document.getElementById(`rule-row-${pressed}`);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'center' });
    });
  };
  useEffect(() => {
    if (!openId) return;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.closest('.rule-page')?.scrollIntoView({ block: 'start' });
  }, [openId]);

  const marksOf = (entry: RulebookReferenceEntry) => [
    ...(activeAilmentId && entry.ownerId === activeAilmentId ? ['지금 돌보는 환자의 질환'] : []),
    ...(helpsPatient(entry) ? ['환자에게 듣는 부위'] : []),
    ...(['ingredient', 'remedy', 'tool'].includes(entry.kind) && inBag(entry) ? ['가방에 있음'] : []),
    ...(growsHere(entry) ? ['지금 여기서 남'] : [])
  ];
  const marks = (entry: RulebookReferenceEntry) => {
    const labels = marksOf(entry);
    return labels.length > 0 && <span className="rules-page__marks">{labels.map(label => <span key={label}>{label}</span>)}</span>;
  };

  const reading = openId ? entryFor(openId) : undefined;
  const before = trail.length > 1 ? entryFor(trail[trail.length - 2]) : undefined;
  const marked = Boolean(reading && personal.bookmarks.some(id => (shownReference(id)?.id || id) === reading.id));
  const mark = (entry: RulebookReferenceEntry) => keep({ ...personal, bookmarks: marked
    ? personal.bookmarks.filter(id => (shownReference(id)?.id || id) !== entry.id) : [...personal.bookmarks, entry.id] });

  return <section className="rules-page" aria-label="규칙 찾기">
    <div className="rules-page__search">
      <input type="search" aria-label="규칙 찾기" placeholder="이름, 약효, p.32" value={query} onChange={event => look({ query: event.target.value, category })} />
      <select aria-label="분류" value={category} onChange={event => look({ query, category: event.target.value })}>
        <option value="">모든 분류</option>
        {ENTRY_CATEGORIES.map(label => <option key={label} value={label}>{label}</option>)}
      </select>
    </div>
    <div className="rules-page__near" role="group" aria-label="바로 찾기">
      {nearWays.map(way => <button type="button" key={way.id} aria-pressed={near === way.id} onClick={() => look({ near: near === way.id ? '' : way.id })}>{way.label}{way.more && <small>{way.more}</small>}</button>)}
    </div>

    {reading ? <article className="rule-page" aria-labelledby="rule-page-title">
      <div className="rule-page__back">
        <button type="button" onClick={backToList}>← 목록으로</button>
        {before && <button type="button" onClick={() => setTrail(current => current.slice(0, -1))}>← {readableReference(before).title}</button>}
        <button type="button" aria-pressed={marked} onClick={() => mark(reading)}>{marked ? '★ 책갈피 빼기' : '☆ 책갈피 꽂기'}</button>
      </div>
      <header>
        <span>{categoryOf(reading)} · p.{reading.sourcePage}</span>
        <h3 id="rule-page-title" ref={headingRef} tabIndex={-1}>{readableReference(reading).title}</h3>
        {marks(reading)}
      </header>
      <RuleReading key={reading.id} entry={reading} page={reading.sourcePage} endPage={reading.endPage} onOpen={open} />
      <RuleMemo key={`memo:${reading.id}`} entry={reading} personal={personal} onKeep={keep} />
    </article> : <>
      <div className="rules-page__found">
        <h3>{heading}</h3><span role="status">{rows.length}가지</span>
        {(wanted || category || near) && <button type="button" onClick={() => look({})}>규칙 목록으로</button>}
      </div>
      {rows.length > 0 ? <ul className="rules-page__list">{rows.slice(0, limit).map(entry => {
        const shown = readableReference(entry);
        return <li key={entry.id}><button type="button" id={`rule-row-${entry.id}`} onClick={() => open(entry.id)}>
          <span className="rules-page__kind">{!oneKind && `${categoryOf(entry)} · `}p.{entry.sourcePage}{mine.has(entry.id) && <span aria-label="책갈피나 메모가 있어요"> ★</span>}</span>
          <strong>{shown.title}</strong>
          {entry.kind === 'source' ? <span className="rules-page__summary" lang="en">{shown.summary}</span>
            : <span className={`rules-page__summary${entry.kind === 'remedy' || entry.kind === 'ailment' ? ' rules-page__summary--whole' : ''}`}><RuleTagText text={shown.summary} /></span>}
          {marks(entry)}
        </button></li>;
      })}</ul> : <div className="rulebook-empty">
        <img className="mascot-empty__art mascot-art" src="/art/mascot-bear.webp" alt="" width="520" height="780" />
        <strong>{wanted ? `‘${wanted}’에 맞는 것이 없어요.` : '아직 아무것도 없어요.'}</strong>
        {wanted && <p>이름의 일부나 Pain 같은 약효, p.32 같은 쪽수로 찾아보세요.</p>}
      </div>}
      {rows.length > limit && <button type="button" className="btn-cozy-secondary show-more" onClick={() => setLimit(current => current + PAGE)}>{Math.min(PAGE, rows.length - limit)}개 더 보기</button>}
    </>}
  </section>;
}

/** The player's own words about an entry. What was once written in another box, or under an older name of the entry, keeps its own box. */
function RuleMemo({ entry, personal, onKeep }: { entry: RulebookReferenceEntry; personal: PersonalRulebookState; onKeep: (next: PersonalRulebookState) => void }) {
  const isHere = (id: string) => (shownReference(id)?.id || id) === entry.id;
  const [boxes] = useState(() => [
    { field: 'notes' as const, id: entry.id, label: '메모' },
    ...Object.keys(personal.notes).filter(id => id !== entry.id && isHere(id)).map(id => ({ field: 'notes' as const, id, label: '전에 쓴 메모' })),
    ...Object.keys(personal.houseRules).filter(isHere).map(id => ({ field: 'houseRules' as const, id, label: '우리끼리 정한 규칙' }))
  ]);
  const write = (field: 'notes' | 'houseRules', id: string, text: string) => {
    const next = { ...personal[field] };
    if (text) next[id] = text; else delete next[id];
    onKeep({ ...personal, [field]: next });
  };
  const checked = personal.consultations.filter(row => row.referenceId && isHere(row.referenceId));
  return <section className="rule-memo">
    {boxes.map(box => <label key={`${box.field}:${box.id}`}><span>{box.label}</span>
      <textarea rows={3} value={personal[box.field][box.id] || ''} onChange={event => write(box.field, box.id, event.target.value)} /></label>)}
    {checked.length > 0 && <div><span>책을 다시 펴 보고 남긴 말</span><ul>{checked.map(row => <li key={row.id}>{row.reason} (p.{row.page})</li>)}</ul></div>}
  </section>;
}
