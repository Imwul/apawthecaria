import { preparationWays, type PreparationWay } from '../preparationWays';
import type { CanonicalToolState } from '../rules/toolEngine';
import { RuleTagText } from './RuleTag';

function Ways({ title, rows, onOpen }: { title: string; rows: readonly PreparationWay[]; onOpen: (way: PreparationWay) => void }) {
  if (!rows.length) return null;
  return <section className="preparation-ways__group">
    <h3>{title}</h3>
    <ul className="trade-rows">
      {rows.map(row => <li className="trade-row" key={row.id}>
        <div className="trade-row__name"><h4>{row.name}</h4>{row.price && <strong>{row.price}</strong>}</div>
        {row.does && <p><RuleTagText text={row.does} /></p>}
        {row.lines.map(line => <p key={line}>{line}</p>)}
        {row.does && <button type="button" className="sheet-link" aria-label={`${row.name}: 룰북 ${row.page}쪽 읽기`} onClick={() => onOpen(row)}>룰북 {row.page}쪽</button>}
      </li>)}
    </ul>
  </section>;
}

/** Which ways of preparing the tools at hand allow, then what each of the others still needs. */
export default function PreparationWays({ tools, conditions, onOpen }: {
  tools: readonly CanonicalToolState[];
  conditions: readonly string[];
  onOpen: (way: PreparationWay) => void;
}) {
  const { now, later } = preparationWays(tools, conditions);
  return <div className="preparation-ways">
    <Ways title="지금 할 수 있어요" rows={now} onOpen={onOpen} />
    <Ways title="아직 할 수 없어요" rows={later} onOpen={onOpen} />
  </div>;
}
