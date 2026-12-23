import { useState, type ReactNode } from 'react';

/** One kept book of records: its name says what is inside, and it opens where it stands. */
export interface ArchiveFold { id: string; title: string; note: string; render: () => ReactNode }

/** The whole records behind the short extracts above them. A closed book is not laid out at all. */
export default function ArchiveFolds({ folds }: { folds: readonly ArchiveFold[] }) {
  const [open, setOpen] = useState<readonly string[]>([]);
  return <section className="archive-folds" aria-labelledby="archive-folds-title">
    <h3 id="archive-folds-title">모아 둔 기록 전체</h3>
    {folds.map(fold => <details key={fold.id} className="foraging-scene__fold" onToggle={event => {
      const shown = event.currentTarget.open;
      setOpen(current => shown ? [...current.filter(id => id !== fold.id), fold.id] : current.filter(id => id !== fold.id));
    }}>
      <summary>{fold.title} <span>{fold.note}</span></summary>
      {open.includes(fold.id) && fold.render()}
    </details>)}
  </section>;
}
