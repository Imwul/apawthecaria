import type { ReactNode } from 'react';
import type { RowMemory, RowTalkView } from '../rowTalk';
import { StoryLines } from './CareParts';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { Act, type ClinicAct } from './PatientClinic';
import { RememberHere } from './RowTalk';
import TradeRows, { type TradeRow } from './TradeRows';

export interface RestSeasonProps {
  status: SceneStatus;
  picture: ReactNode;
  here: string[];
  /** What just happened, when the row it happened in is no longer on the page. */
  told: string[];
  /** p.40: heard before the activity, and not instead of it. */
  rumour?: TradeRow;
  /** p.41–43: one of these. Absent once it is done. */
  activities?: TradeRow[];
  closed: TradeRow[];
  /** The season's end, once the activity is behind. */
  season?: { story: string[]; memory?: RowMemory; rows: TradeRow[] };
  visits: ClinicAct[];
  /** The player's own clinic, when it stands here. */
  home: Array<{ title: string; lines: string[]; rows: TradeRow[] }>;
  extras?: ReactNode;
  view: RowTalkView | null;
  talk: ReactNode;
  onRemember: (journalId: string, text: string) => void;
}

/** Between two Journeys (p.40–43): what is heard, what one does, and whether the season turns. */
export default function RestSeason(props: RestSeasonProps) {
  const rows = (label: string, list: readonly TradeRow[]) => <TradeRows label={label} rows={list} view={props.view} talk={props.talk} />;
  const { season, rumour, activities } = props;
  // Corners with nothing to read first stand beside each other instead of below each other.
  const corners = props.home.filter(part => part.lines.length === 0);
  return <div className="clinic road rest-season">
    <div className="clinic__status"><SceneStatusLine status={props.status} /></div>
    <div className="rest-season__top">
      <section className="road__here" aria-label="휴식기">
        <h3>{season ? '한 계절이 저물어 가요' : '잠시 쉬어 가요'}</h3>
        <StoryLines lines={props.told} />
        {props.here.map(line => <p key={line}>{line}</p>)}
        {season && <StoryLines lines={season.story} />}
        {season?.memory && <RememberHere key={season.memory.journalId} label={season.memory.label} onKeep={text => props.onRemember(season.memory!.journalId, text)} />}
      </section>
      {props.picture}
    </div>
    {season && <section className="journey-step" aria-labelledby="rest-season-turn">
      <h3 id="rest-season-turn">다음 계절로 넘어갈까요?</h3>
      {rows('계절', season.rows)}
    </section>}
    {rumour && <section className="journey-step" aria-labelledby="rest-season-rumour">
      <h3 id="rest-season-rumour">떠도는 소문이 있어요</h3>
      {rows('소문', [rumour])}
    </section>}
    {activities && <section id="downtime-activity-choice" className="journey-step" aria-labelledby="rest-season-what" tabIndex={-1}>
      <h3 id="rest-season-what">무엇을 하며 지낼까요?</h3>
      <p>휴식기마다 하나만 할 수 있어요. 고르면 물어볼 것이 바로 아래에 이어져요.</p>
      {rows('휴식기 활동', activities)}
      {props.closed.length > 0 && <details className="foraging-scene__fold"><summary>이번에는 못 하는 것 {props.closed.length}가지</summary>
        {rows('이번에는 못 하는 활동', props.closed)}
      </details>}
    </section>}
    {props.home.length > 0 && <section className="journey-step" aria-labelledby="rest-season-home">
      <h3 id="rest-season-home">약제소에서 할 일</h3>
      {props.home.filter(part => part.lines.length > 0).map(part => <div key={part.title} className="rest-season__part">
        <h4>{part.title}</h4>
        {part.lines.map(line => <p key={line}>{line}</p>)}
        {part.rows.length > 0 && rows(part.title, part.rows)}
      </div>)}
      {corners.length > 0 && rows('약제소의 시설', corners.flatMap(part => part.rows.map(row => ({ ...row, where: part.title }))))}
    </section>}
    {props.visits.length > 0 && <section className="journey-step" aria-labelledby="rest-season-visits">
      <h3 id="rest-season-visits">들를 곳이 있나요?</h3>
      {props.visits.map(act => <Act key={act.label} act={act} />)}
    </section>}
    {props.extras}
  </div>;
}
