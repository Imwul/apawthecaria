import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { CareWindow, Chosen, StoryLines } from './CareParts';
import ChoiceList from './ChoiceList';
import { SceneCards, type EncounterSceneProps, type SceneStatus } from './EncounterScene';
import { Act, type ClinicAct } from './PatientClinic';

export type BarterCard = { suit: string; value: number; owner: string };

export type BarterStage =
  | { at: 'place'; places: ChoiceOption[]; onPlace: (id: string) => void }
  | { at: 'part'; place: string; onBack?: () => void; /** What the first group of Parts is good for. */ helpingFor?: string; /** What the trip costs, whatever comes of it. */ cost?: string; helping: ChoiceOption[]; others: ChoiceOption[]; onPart: (id: string) => void }
  /** The card decides, unless there is gossip to trade for it. */
  | { at: 'card'; acts: ClinicAct[] }
  | { at: 'price'; owed: number; ways: ChoiceOption[]; short?: string; onPay: (id: string) => void; leave: ClinicAct }
  | { at: 'done'; onDone: (note: string) => void };

/** Bartering (p.34–35) on one sheet: where, for what, whom one meets, the card, the haggling, the trade. */
export default function BarterScene({ status, pinned, cardImage, title, want, story, cards, verdict, stage, problem, onLeave, onOpenRulebook }: {
  status: SceneStatus;
  pinned?: ReactNode;
  cardImage: EncounterSceneProps['cardImage'];
  title: string;
  /** What is being traded for, and how rare it is here. */
  want: string[];
  /** The street scene it began with. */
  story: string[];
  cards: BarterCard[];
  verdict: string[];
  stage: BarterStage;
  problem: string;
  onLeave?: () => void;
  onOpenRulebook: () => void;
}) {
  const [note, setNote] = useState('');
  return <CareWindow
    kind="물물교환" page={34} title={title} status={status} pinned={pinned} wide={stage.at === 'part'}
    onLeave={onLeave} leaveLabel={stage.at === 'place' || stage.at === 'part' ? '그만두기' : '나중에 이어 하기'} onOpenRulebook={onOpenRulebook}
    next={stage.at === 'done' ? { label: '다음', onPress: () => stage.onDone(note) } : undefined}
  >
    <StoryLines lines={story} />
    {want.length > 0 && <div className="barter-scene__want">{want.map(line => <p key={line} className="encounter-scene__text">{line}</p>)}</div>}
    {problem && <p className="encounter-scene__notice" role="alert">{problem}</p>}

    {stage.at === 'place' && <section>
      <h3>어디서 바꿀까요?</h3>
      <ChoiceList decides label="물물교환할 곳" value="" options={stage.places} onChange={stage.onPlace} />
    </section>}

    {stage.at === 'part' && <>
      <Chosen onUndo={stage.onBack} undoLabel="다른 곳 고르기">{stage.place}</Chosen>
      <p className="encounter-scene__text">구하고 싶은 부위를 누르면 거리로 나가요. 먼저 누군가를 만나고, 그다음 카드를 한 장 뽑아요. 카드 값이 희귀도보다 낮으면 모자란 만큼 값을 치러요.{stage.cost && ` ${stage.cost}`}</p>
      {stage.helping.length > 0 && <section className="barter-scene__parts">
        <h3>{stage.helpingFor || '이 환자에게 듣는 부위'}</h3>
        <ChoiceList decides label={stage.helpingFor || '환자에게 듣는 부위'} value="" options={stage.helping} onChange={stage.onPart} />
      </section>}
      <section className="barter-scene__parts">
        <h3>{stage.helping.length > 0 ? '그 밖의 부위' : '구할 수 있는 부위'}</h3>
        <ChoiceList decides label="그 밖의 부위" value="" options={stage.others} onChange={stage.onPart} />
      </section>
    </>}

    {cards.length > 0 && <SceneCards cards={cards.map(card => ({ ...card, mine: false }))} cardImage={cardImage} />}
    <StoryLines lines={verdict} />

    {stage.at === 'card' && <section className="barter-scene__acts">
      <h3>이제 어떻게 할까요?</h3>
      {stage.acts.map((act, index) => <Act key={act.label} act={act} primary={index === 0} />)}
    </section>}

    {stage.at === 'price' && <section className="barter-scene__acts">
      <h3>모자란 {stage.owed}만큼 무엇을 더 줄까요?</h3>
      {stage.ways.length > 0
        ? <ChoiceList decides label="치를 값" value="" options={stage.ways} onChange={stage.onPay} />
        : <p className="encounter-scene__notice">{stage.short}</p>}
      <Act act={stage.leave} />
    </section>}

    {stage.at === 'done' && <label className="encounter-scene__memory">
      <span>누구와 무엇을 주고받았나요?<small>안 써도 괜찮아요</small></span>
      <textarea value={note} onChange={event => setNote(event.target.value)} />
    </label>}
  </CareWindow>;
}
