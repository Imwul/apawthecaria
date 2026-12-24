import { useState, type ReactNode } from 'react';

const PAGE = 24;

export interface AlmanacRow { id: string; category: string; region?: string }
interface Fold<T> { key: string; title: string; rows: T[] }

/** The groups a long record is folded into, in the order given; nothing is left out. */
const foldsBy = <T extends AlmanacRow>(rows: readonly T[], key: (row: T) => string, title: (key: string) => string, order: readonly string[] = []): Fold<T>[] => {
  const keys = [...new Set([...order, ...rows.map(key)])];
  return keys.map(value => ({ key: value, title: title(value), rows: rows.filter(row => key(row) === value) })).filter(fold => fold.rows.length > 0);
};

function Rows<T extends AlmanacRow>({ rows, renderEntry }: { rows: readonly T[]; renderEntry: (row: T) => ReactNode }) {
  const [shown, setShown] = useState(PAGE);
  const left = rows.length - shown;
  return <>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '0.75rem' }}>{rows.slice(0, shown).map(renderEntry)}</div>
    {left > 0 && <button type="button" className="btn-cozy-secondary show-more" onClick={() => setShown(current => current + PAGE)}>다음 {Math.min(PAGE, left)}개 보기 · {left}개 남음</button>}
  </>;
}

/** One group. A closed one is not laid out at all. */
function Group<T extends AlmanacRow>({ fold, children }: { fold: Fold<T>; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details className="foraging-scene__fold" onToggle={event => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open); }}>
    <summary>{fold.title} <span>{fold.rows.length}가지</span></summary>
    {open && children()}
  </details>;
}

/** Everything the player has come across, by kind and then by Region, with a search over all of it. */
export default function WorldAlmanac<T extends AlmanacRow>({ entries, categories, regionLabel, wordsOf, renderEntry }: {
  entries: readonly T[];
  categories: Readonly<Record<string, string>>;
  regionLabel: (region: string) => string;
  /** What the search looks through: the words this entry shows. */
  wordsOf: (row: T) => string;
  renderEntry: (row: T) => ReactNode;
}) {
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const found = wanted ? entries.filter(row => wordsOf(row).toLowerCase().includes(wanted)) : [];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
    {entries.length > PAGE && <div className="choice-list__filter">
      <label htmlFor="world-almanac-find">이름·장소로 찾기</label>
      <input id="world-almanac-find" type="search" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} />
    </div>}
    {wanted ? <section aria-live="polite" aria-label="찾은 기록">
      <p>{found.length > 0 ? `${found.length}가지를 찾았어요.` : '그런 이름은 아직 적히지 않았어요.'}</p>
      <Rows key={wanted} rows={found} renderEntry={renderEntry} />
    </section> : foldsBy(entries, row => row.category, key => categories[key] || '그 밖의 기록', Object.keys(categories)).map(kind => <Group key={kind.key} fold={kind}>{() => {
      const regions = foldsBy(kind.rows, row => row.region || '', key => key ? regionLabel(key) : '지역을 적지 않은 곳');
      return kind.rows.length > PAGE && regions.length > 1
        ? regions.map(region => <Group key={region.key} fold={region}>{() => <Rows rows={region.rows} renderEntry={renderEntry} />}</Group>)
        : <Rows rows={kind.rows} renderEntry={renderEntry} />;
    }}</Group>)}
  </div>;
}
