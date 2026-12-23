import type { ReactNode } from 'react';
import type { RowTalkView } from '../rowTalk';
import { StoryLines } from './CareParts';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { Act, type ClinicAct } from './PatientClinic';
import TradeRows, { type TradeRow } from './TradeRows';

export interface MarketSection {
  id: string;
  title: string;
  lines?: string[];
  rows: TradeRow[];
  /** Sold somewhere else: folded away, but there for whoever plans ahead. */
  elsewhere?: TradeRow[];
  /** A shop that is not a list of things to buy. */
  extra?: ReactNode;
}

/** Guild services, tools, the smithy, the wagon and Companions of one place (p.58–71). */
export default function MarketPlace({ status, pinned, title, here, told, goneFrom, have, sections, back, bypass, view, talk }: {
  status: SceneStatus;
  pinned?: ReactNode;
  title: string;
  here: string[];
  told: string[];
  /** The shop whose row left the page with what was just settled. */
  goneFrom?: string;
  /** What the player owns, beside everything there is to choose. */
  have: Array<{ title: string; lines: string[] }>;
  sections: readonly MarketSection[];
  back: ClinicAct[];
  bypass: { on: boolean; onChange: (on: boolean) => void };
  view: RowTalkView | null;
  talk: ReactNode;
}) {
  const rows = (label: string, list: readonly TradeRow[]) => <TradeRows label={label} rows={list} view={view} talk={talk} />;
  return <div className="clinic road market">
    <div className="clinic__status"><SceneStatusLine status={status} pinned={pinned} /></div>
    <section className="road__here" aria-label="장터"><h3>{title}</h3>
      <StoryLines lines={told} />
      {here.map(line => <p key={line}>{line}</p>)}
      <nav className="market__jump" aria-label="장터의 가게">{sections.map(section => <button key={section.id} type="button" className="clinic__quiet"
        onClick={() => document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{section.title}</button>)}</nav>
    </section>
    <div className="market__spread">
      <aside className="market__have" aria-label="지금 가진 것">
        {have.map(part => <div key={part.title}><h4>{part.title}</h4>{part.lines.map((line, index) => <p key={index}>{line}</p>)}</div>)}
      </aside>
      <div className="market__shops">
        {sections.map(section => <section key={section.id} id={section.id} className="journey-step" aria-label={section.title}>
          <h3>{section.title}</h3>
          {section.lines?.map(line => <p key={line}>{line}</p>)}
          {section.id === goneFrom && talk}
          {section.rows.length > 0 && rows(section.title, section.rows)}
          {section.extra}
          {section.elsewhere && section.elsewhere.length > 0 && <details className="foraging-scene__fold"><summary>다른 곳에 가면 있는 것 {section.elsewhere.length}가지</summary>
            {rows(`다른 곳의 ${section.title}`, section.elsewhere)}
          </details>}
        </section>)}
        <footer className="journey-step" aria-label="장터를 나서기">
          <h3>볼일을 다 봤나요?</h3>
          {back.map((act, index) => <Act key={act.label} act={act} primary={index === 0} />)}
          <label className="market__bypass"><input type="checkbox" checked={bypass.on} onChange={event => bypass.onChange(event.target.checked)} /> 어디서든 모두 살 수 있게 하기 (룰북에는 없는 편의예요)</label>
        </footer>
      </div>
    </div>
  </div>;
}
