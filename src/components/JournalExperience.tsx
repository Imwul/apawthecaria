import { useState } from 'react';
import { localizeRegionLabel, localizeSeasonLabel } from '../localization/gameplayKo';
import { referenceForJournalTab } from '../rulebook/context';
import type { RulebookReferenceRequest } from '../rulebook/types';
import type { JournalTab } from '../sessionNavigation';
import { isActivityJournalEntry } from '../journalSemantics';

export type { JournalTab } from '../sessionNavigation';
type ChapterTab = Exclude<JournalTab, 'play'>;

/** Five tabs. Two of them are books with several parts; the parts stand on one line inside the book. */
const TABS: ReadonlyArray<{ id: string; label: string; parts: ReadonlyArray<{ id: JournalTab; label: string }> }> = [
  { id: 'play', label: '진행', parts: [{ id: 'play', label: '진행' }] },
  { id: 'map', label: '지도', parts: [{ id: 'map', label: '지도' }] },
  { id: 'bio', label: '나와 가방', parts: [{ id: 'bio', label: '나와 가방' }] },
  { id: 'book', label: '책', parts: [{ id: 'reagents', label: '영약재' }, { id: 'ailments', label: '질환 사전' }, { id: 'almanack', label: '규칙' }] },
  { id: 'journals', label: '일지', parts: [{ id: 'journals', label: '나의 이야기' }, { id: 'patientArchive', label: '진료 기록' }, { id: 'livingArchive', label: '발견과 기억' }] }
];
const holds = (tab: typeof TABS[number], page: JournalTab) => tab.parts.some(part => part.id === page);

export function JournalNavigation({ activeTab, onChange }: { activeTab: JournalTab; onChange: (tab: JournalTab) => void }) {
  // A book opens where it was last left.
  const [left, setLeft] = useState<Record<string, JournalTab>>({});
  const current = TABS.find(tab => holds(tab, activeTab))!;
  if (left[current.id] !== activeTab) setLeft({ ...left, [current.id]: activeTab });
  return <nav className="station-navigation direct-navigation" aria-label="플레이 도구">
    <div className="direct-navigation__main">
      {TABS.map(tab => <button key={tab.id} type="button"
        className={`journal-tab journal-tab--${tab.id}${tab === current ? ' journal-tab--active' : ''}`}
        aria-current={tab === current ? 'page' : undefined}
        onClick={() => { if (tab !== current) onChange(left[tab.id] || tab.parts[0].id); }}><span>{tab.label}</span></button>)}
    </div>
  </nav>;
}

/** The parts of the open book; nothing for a tab that is a single page. */
export function BookParts({ activeTab, onChange }: { activeTab: JournalTab; onChange: (tab: JournalTab) => void }) {
  const book = TABS.find(tab => holds(tab, activeTab))!;
  return book.parts.length < 2 ? null : <nav className="task-shelf" aria-label={`${book.label}에서 펼칠 곳`}>
    {book.parts.map(part => <button key={part.id} type="button" className="task-shelf__tab" aria-current={part.id === activeTab ? 'page' : undefined}
      onClick={() => { if (part.id !== activeTab) onChange(part.id); }}>{part.label}</button>)}
  </nav>;
}

const CHAPTERS: Record<ChapterTab, { title: string; purpose: string }> = {
  map: { title: '세계 지도', purpose: '장소와 이어진 길을 살펴봐요.' },
  bio: { title: '나와 가방', purpose: '함께 걷는 이와 가지고 있는 것들이에요.' },
  reagents: { title: '영약재', purpose: '필요한 약효에서 시작해 부위, 조제법, 도구를 찾아요.' },
  ailments: { title: '질환 사전', purpose: '질환마다 기한과 필요한 약효를 견주어 봐요.' },
  almanack: { title: '규칙', purpose: '이름이나 용어로 룰북을 찾아요.' },
  journals: { title: '나의 이야기', purpose: '당신의 문장으로 여행을 기억하세요.' },
  patientArchive: { title: '진료 기록', purpose: '만났던 환자들의 증상, 처방, 결과를 다시 읽어요.' },
  livingArchive: { title: '발견과 기억', purpose: '지나온 장소와 발견, 만남과 기념품을 함께 살펴봐요.' }
};

export function ChapterOpening({ tab, state, maxCarry, onOpenReference }: {
  tab: ChapterTab; state: any; maxCarry: number;
  onOpenReference: (request: RulebookReferenceRequest) => void;
}) {
  const chapter = CHAPTERS[tab];
  const journalCount = state.journals?.filter((row: any) => !isActivityJournalEntry(row)).length || 0;
  const notes = tab === 'journals' ? [`${journalCount}편의 일지`, localizeSeasonLabel(state.currentSeason)]
    : tab === 'bio' ? [`${state.bio?.name || '약제사'}`, `휴대 한도 ${maxCarry}`]
    : tab === 'patientArchive' ? [`${(state.patientArchive?.length || 0) + (state.patientCasebook?.length || 0)}건의 진료`, localizeSeasonLabel(state.currentSeason)]
    : [localizeSeasonLabel(state.currentSeason), `${localizeRegionLabel(state.currentRegion)} 관찰`];
  return <header className="chapter-opening station-heading" aria-labelledby={`chapter-title-${tab}`}>
    <div className="station-heading__copy">
      <h2 id={`chapter-title-${tab}`}>{chapter.title}</h2><p>{chapter.purpose}</p>
    </div>
    {tab !== 'almanack' && <div className="station-heading__tools">
      <ul className="chapter-opening__notes" aria-label="현재 기록 요약">{notes.map(note => <li key={note}>{note}</li>)}</ul>
      <button type="button" className="workspace-link" onClick={() => onOpenReference(referenceForJournalTab(tab, state))}>이 화면의 규칙 ↗</button>
    </div>}
  </header>;
}
