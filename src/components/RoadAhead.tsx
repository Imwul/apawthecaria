import { useState, type ReactNode, type SyntheticEvent } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import ChoiceList from './ChoiceList';
import ForagePlaces, { type ForagePlaceGroup } from './ForagePlaces';
import { StoryLines } from './CareParts';
import { Act, type ClinicAct } from './PatientClinic';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';

export interface RoadChore { title: string; lines?: string[]; acts: ClinicAct[] }

export interface RoadAheadProps {
  status: SceneStatus;
  title: string;
  /** Where the player stands and what holds them back, one sentence each. */
  here: string[];
  /** What just happened on this page. */
  told: string[];
  onUndo?: () => void;
  /** Why the last press did not lead anywhere. */
  message?: string;
  /** What can still be done before setting out. */
  chores: readonly RoadChore[];
  /** Who is here only until the traveller leaves. */
  beside?: ReactNode;
  drop?: { title: string; note: string; items: ChoiceOption[]; onDrop: (id: string) => void };
  ways?: { value: string; options: ChoiceOption[]; onChange: (value: string) => void };
  question: string;
  note: string;
  groups: readonly ForagePlaceGroup[];
  onGo: (id: string) => void;
  /** Picking the road leg by leg; absent while flying. */
  walk?: {
    begun: boolean;
    soFar: string;
    next: ChoiceOption[];
    onStep: (id: string) => void;
    onBack?: () => void;
    finish: ClinicAct;
    unmapped: ChoiceOption[];
    onUnmapped: (id: string) => void;
  };
  extras?: ReactNode;
  /** The map, with the place being looked at marked on it. */
  map: (looked: string | null) => ReactNode;
}

export function RoadChoreCard({ chore }: { chore: RoadChore }) {
  return <section className="forage-places" aria-label={chore.title}>
    <h4>{chore.title}</h4>
    {chore.lines?.map(line => <p key={line}>{line}</p>)}
    {chore.acts.map(act => <Act key={act.label} act={act} />)}
  </section>;
}

/** The two of them walking, in the blank end of the title's own line. A name long enough to need that room keeps it. */
function RoadWalkers({ title }: { title: string }) {
  if (title.length > 16) return null;
  return <img className={title.length > 12 ? 'mascot-art road__walkers road__walkers--wide-only' : 'mascot-art road__walkers'} src="/art/mascots-walking.webp" alt="" aria-hidden="true" width="960" height="640" />;
}

/**
 * Before a Move: where I am and what limits me, what can be put right first, and where today's road
 * may end. Pressing a place goes there; the map beside the list shows which place is meant.
 */
export default function RoadAhead(props: RoadAheadProps) {
  const { walk } = props;
  const [looked, setLooked] = useState<string | null>(null);
  const [walking, setWalking] = useState(Boolean(walk?.begun));
  const look = (event: SyntheticEvent) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('.road__places [data-choice]')?.dataset.choice;
    if (id && id !== looked) setLooked(id);
  };

  return <div className="clinic road">
    <div className="clinic__status"><SceneStatusLine status={props.status} /></div>
    <div className="road__spread">
      <section className="road__here" aria-label="지금 있는 곳">
        <h3>{props.title}</h3>
        <RoadWalkers title={props.title} />
        {props.here.map(line => <p key={line}>{line}</p>)}
      </section>
      <div className="road__map">{props.map(looked)}</div>
      <div className="road__choices" onPointerOver={look} onFocus={look}>
        {(props.told.length > 0 || props.message) && <div>
          <StoryLines lines={props.told} />
          {props.onUndo && <button type="button" className="clinic__quiet" onClick={props.onUndo}>되돌리기</button>}
          {props.message && <p className="road__message" role="alert">{props.message}</p>}
        </div>}

        {props.chores.map(chore => <RoadChoreCard key={chore.title} chore={chore} />)}

        {props.beside}

        {props.drop && <section className="forage-places" aria-label="물건 내려놓기">
          <h4>{props.drop.title}</h4>
          <p>{props.drop.note}</p>
          <ChoiceList decides label="내려놓을 물건" value="" options={props.drop.items} onChange={props.drop.onDrop} />
        </section>}

        {props.ways && <section className="forage-places" aria-label="가는 방법">
          <h4>어떻게 갈까요?</h4>
          <ChoiceList label="가는 방법" value={props.ways.value} options={props.ways.options} onChange={props.ways.onChange} />
        </section>}

        <div className="road__ask">
          <h3>{props.question}</h3>
          <p>{props.note}</p>
        </div>
        <div className="road__places"><ForagePlaces groups={props.groups} onGo={props.onGo} /></div>

        {walk && <details className="foraging-scene__fold road__walk" open={walking} onToggle={event => setWalking(event.currentTarget.open)}>
          <summary>지나갈 길을 한 곳씩 고르기</summary>
          <p>{walk.soFar}</p>
          {walk.begun && <div className="road__acts">
            <Act act={walk.finish} primary />
            {walk.onBack && <button type="button" className="clinic__quiet" onClick={walk.onBack}>한 곳 되돌리기</button>}
          </div>}
          {walk.next.length > 0 && <div className="road__places forage-places">
            <h4>{walk.begun ? '더 갈까요?' : '먼저 어디로 갈까요?'}</h4>
            <ChoiceList decides label="이어진 곳" value="" options={walk.next} onChange={walk.onStep} />
          </div>}
          {walk.unmapped.length > 0 && <details className="foraging-scene__fold road__places">
            <summary>지도에 길이 그려지지 않은 곳으로 잇기</summary>
            <p>룰북 지도에는 길이 있는데 앱의 지도에 없을 때만 써요. 한 곳을 잇는 데 1경로가 들어요.</p>
            <ChoiceList decides label="길이 그려지지 않은 곳" value="" options={walk.unmapped} onChange={walk.onUnmapped} />
          </details>}
        </details>}
        {props.extras}
      </div>
    </div>
  </div>;
}
