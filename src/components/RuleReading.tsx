import { readableReference, referenceChoices, relatedReferences } from '../rulebook/readingPresentation';
import type { RulebookReferenceDetail, RulebookReferenceEntry } from '../rulebook/types';
import ReaderGuide from './ReaderGuide';
import RulebookSourceText from './RulebookSourceText';
import { RuleTagText } from './RuleTag';
import { rulebookFacts, RULEBOOK_KIND_LABELS } from './rulebookPresentation';

const SHOWN_AT_ONCE = 8;
/** Each suit drawn starts its own line; “♣ 또는 ♠” is read as one. */
const bySuit = (choice: string) => choice.replace(/(?<!또는|[♥♦♣♠·/,]) (?=[♥♦♣♠][^—]{0,16} — )/gu, '\n');
const TAGGED = new Set(['필요 약효', '약효']);

/** One entry of the rulebook, read from top to bottom: what it is, its facts, its choices, the rule itself, and where to read on. */
export default function RuleReading({ entry, page, endPage, facts = [], onOpen }: {
  entry: RulebookReferenceEntry;
  page: number;
  endPage?: number;
  /** Facts the place that opened this already knows. */
  facts?: RulebookReferenceDetail[];
  onOpen: (id: string) => void;
}) {
  const shown = readableReference(entry);
  const choices = referenceChoices(entry);
  const rule = RULEBOOK_KIND_LABELS[entry.kind] === '규칙';
  const rows = [...facts, ...rulebookFacts(shown)];
  // An ailment and a Part say the same in their facts; a rule says it in its first step.
  const summary = ['ailment', 'remedy', 'source'].includes(entry.kind) || (rule && entry.kind !== 'guidance') ? '' : shown.summary;
  const link = (row: RulebookReferenceEntry) => <button type="button" key={row.id} onClick={() => onOpen(row.id)}>{readableReference(row).title}</button>;
  return <div className="rule-reading">
    {summary && <p>{summary}</p>}
    {rows.length > 0 && <dl>{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{TAGGED.has(row.label) ? <RuleTagText text={row.value} /> : row.value}</dd></div>)}</dl>}
    {choices.length > 0 && <section><h4>고를 수 있는 일</h4><ul className="reference-choices">{choices.map((choice, index) => <li key={index}>{bySuit(choice)}</li>)}</ul></section>}
    {rule && <ReaderGuide page={page} />}
    {relatedReferences(entry).length > 0 && <nav className="rule-reading__related" aria-label="함께 읽기">
      <h4>함께 읽기</h4>
      {relatedReferences(entry).map(group => <div key={group.label}>
        <span>{group.label}</span>
        <div>
          {group.entries.slice(0, SHOWN_AT_ONCE).map(link)}
          {group.entries.length > SHOWN_AT_ONCE && <details><summary>{group.entries.length - SHOWN_AT_ONCE}개 더 보기</summary><div>{group.entries.slice(SHOWN_AT_ONCE).map(link)}</div></details>}
        </div>
      </div>)}
    </nav>}
    <RulebookSourceText page={page} endPage={endPage} />
  </div>;
}
