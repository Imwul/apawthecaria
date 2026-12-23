import { Fragment, type ReactNode } from 'react';
import type { RowTalkView } from '../rowTalk';
import { RuleTagText } from './RuleTag';

/** One thing to do or buy: what it is, what it costs, what it brings, and the press. */
export interface TradeRow {
  id: string;
  title: string;
  /** The corner it stands in, when rows of several corners share the page. */
  where?: string;
  price?: string;
  note?: string;
  lines?: string[];
  /** Absent when there is nothing left to press here. */
  act?: { label: string; blocked?: string; onPress: () => void };
}

/** Rows side by side; a press opens the rest of its story under the line it stands in. */
export default function TradeRows({ label, rows, view, talk }: {
  label: string;
  rows: readonly TradeRow[];
  view: RowTalkView | null;
  /** Drawn under the row the talk belongs to. */
  talk: ReactNode;
}) {
  return <ul className="trade-rows" aria-label={label}>
    {rows.map(row => {
      const open = view?.place === row.id && Boolean(view.question || view.lines.length || view.problem);
      return <Fragment key={row.id}>
        <li className={`trade-row${open ? ' is-open' : ''}`} data-row={row.id}>
          {row.where && <span className="encounter-scene__kind">{row.where}</span>}
          <div className="trade-row__name"><h4>{row.title}</h4>{row.price && <strong><RuleTagText text={row.price} /></strong>}</div>
          {row.note && <p><RuleTagText text={row.note} /></p>}
          {row.lines?.map(line => <p key={line}><RuleTagText text={line} /></p>)}
          {row.act && <div className="trade-row__act">
            <button type="button" className="btn-cozy-secondary" disabled={Boolean(row.act.blocked)} aria-label={`${row.title}: ${row.act.label}`} onClick={row.act.onPress}>{row.act.label}</button>
            {row.act.blocked && <span><RuleTagText text={row.act.blocked} /></span>}
          </div>}
        </li>
        {open && <li className="trade-rows__talk">{talk}</li>}
      </Fragment>;
    })}
  </ul>;
}
