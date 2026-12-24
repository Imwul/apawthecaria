import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import ChoiceList from './ChoiceList';
import ForagePlaces, { type ForagePlaceGroup } from './ForagePlaces';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { SpeciesPicker, StoryLines } from './CareParts';
import StandInForm, { type StandInAnswer, type StandInEffect } from './StandInForm';

/** One thing to press, or the reason it cannot be pressed now. */
export interface ClinicAct { label: string; note?: string; blocked?: string; onPress: () => void }

export interface ClinicPatientView {
  name: string;
  species: string;
  impression: string;
  note: string;
  ailment: string;
  /** How heavy it is and how long is left, in words. */
  time: string;
  /** What a wound of one's own costs when it is not treated in time. */
  stake?: string;
  /** The printed Ailment, for whoever wants to read it again. */
  story: Array<{ label: string; text: string }>;
  /** Every Ailment this Patient has, when there is more than one. */
  ailments: ChoiceOption[];
  ailmentId: string;
  identity: { name: string; speciesOptions: string[]; species: string; blocked?: string };
}

export interface PatientClinicProps {
  status: SceneStatus;
  needs?: ReactNode;
  picture: ReactNode;
  patient: ClinicPatientView;
  /** What just happened here. */
  told: string[];
  /** The one thing to do next, when there is no doubt about it. */
  first?: { title: string; note: string; act: ClinicAct };
  /** Making a Remedy although nothing says it will be enough yet. */
  look?: ClinicAct;
  places: readonly ForagePlaceGroup[];
  onGo: (id: string) => void;
  barter: { act: ClinicAct; lines: string[] };
  standIn: {
    effects: StandInEffect[];
    methods: ChoiceOption[];
    direct: boolean;
    active?: { text: string; acts: ClinicAct[] };
    onAnswer: (answer: StandInAnswer) => void;
  };
  extras: ReactNode;
  sendAway: ClinicAct;
  onAilment: (id: string) => void;
  onIdentity: (name: string, species: string) => void;
  onOpenAilment?: () => void;
}

export function Act({ act, primary = false }: { act: ClinicAct; primary?: boolean }) {
  return <div className="clinic__act">
    <button type="button" className={primary ? 'btn-cozy-primary' : 'btn-cozy-secondary'} disabled={Boolean(act.blocked)} onClick={act.onPress}>{act.label}</button>
    {(act.blocked || act.note) && <span>{act.blocked || act.note}</span>}
  </div>;
}

function Identity({ identity, onDone }: { identity: ClinicPatientView['identity']; onDone: (name: string, species: string) => void }) {
  const [name, setName] = useState(identity.name);
  return <div className="clinic__identity">
    <label>이름<input type="text" value={name} placeholder="비워 두면 이름 없이 지내요" onChange={event => setName(event.target.value)} /></label>
    <div><button type="button" className="btn-cozy-secondary" onClick={() => onDone(name, identity.species)}>이름만 고치기</button></div>
    <p>동물도 바꾸려면 골라 주세요. 이름까지 함께 고쳐요.</p>
    <SpeciesPicker options={identity.speciesOptions} value={identity.species} onPick={species => onDone(name, species)} />
  </div>;
}

/**
 * The clinic in play order: who is here and what helps them, what the Bag already has toward it,
 * what can be done now. Anything with consequences opens its own window.
 */
export default function PatientClinic(props: PatientClinicProps) {
  const { patient, first, standIn } = props;
  const [editing, setEditing] = useState(false);
  const gather = <div id="patient-acquisition-panel" className="clinic__gather" tabIndex={-1}>
    <ForagePlaces groups={props.places} onGo={props.onGo} />
    <section className="forage-places" aria-label="물물교환">
      <h4>가까운 마을에서 바꿔 올까요?</h4>
      {props.barter.lines.map(line => <p key={line}>{line}</p>)}
      <Act act={props.barter.act} />
    </section>
    <section className="forage-places" aria-label="대신할 재료">
      {standIn.active ? <>
        <h4>대신할 재료를 찾고 있어요</h4>
        <p>{standIn.active.text}</p>
        {standIn.active.acts.map(act => <Act key={act.label} act={act} />)}
      </> : null}
      {standIn.effects.length > 0 && <StandInForm key={patient.ailmentId} effects={standIn.effects} methods={standIn.methods} direct={standIn.direct}
        title={standIn.active ? '다른 재료로 바꿔 찾기' : '마땅한 재료가 없어요'} onAnswer={standIn.onAnswer} />}
    </section>
  </div>;

  return <div className="clinic">
    <div className="clinic__status"><SceneStatusLine status={props.status} pinned={props.needs} /></div>

    <section className="clinic__who" aria-label="지금 돌보는 환자">
      <div>
        <h4 className="clinic__name">{patient.name}</h4>
        <p>{[patient.species, patient.impression].filter(Boolean).join(' · ')}
          {!editing && !patient.identity.blocked && <button type="button" className="clinic__quiet" onClick={() => setEditing(true)}>이름·종 고치기</button>}</p>
        {editing && <Identity identity={patient.identity} onDone={(name, species) => { setEditing(false); props.onIdentity(name, species); }} />}
        {patient.note && <p className="clinic__note">{patient.note}</p>}
        <p className="clinic__ailment"><strong>{patient.ailment}</strong> <span>{patient.time}</span></p>
        {patient.stake && <p>{patient.stake}</p>}
        <details className="foraging-scene__fold"><summary>질환 이야기 읽기</summary>
          {patient.story.map(row => <p key={row.text}>{row.label && <b>{row.label} </b>}{row.text}</p>)}
          {props.onOpenAilment && <button type="button" className="clinic__quiet" onClick={props.onOpenAilment}>도감에서 보기</button>}
        </details>
      </div>
      {props.picture}
    </section>

    {patient.ailments.length > 1 && <section className="forage-places" aria-label="먼저 돌볼 질환">
      <h4>앓는 곳이 {patient.ailments.length}군데예요. 무엇부터 돌볼까요?</h4>
      <ChoiceList label="먼저 돌볼 질환" value={patient.ailmentId} options={patient.ailments} onChange={props.onAilment} />
    </section>}

    <StoryLines lines={props.told} />

    <div id="treatment-workspace" className="clinic__first" tabIndex={-1}>
      {first && <><h4>{first.title}</h4><p>{first.note}</p><Act act={first.act} primary /></>}
      {!first && props.look && <Act act={props.look} />}
    </div>

    {first ? <details className="foraging-scene__fold"><summary>재료를 더 모으기</summary>{gather}</details> : gather}

    {props.extras}
    <footer className="clinic__leave"><Act act={props.sendAway} /></footer>
  </div>;
}
