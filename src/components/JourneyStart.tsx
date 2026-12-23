import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { startWaiting } from '../journeyPages';
import { settleKoreanParticles } from '../localization/koreanRuleTerms';
import AskOnce from './AskOnce';
import { Chosen, StoryLines } from './CareParts';
import { SpreadCard } from './CharacterSpread';
import type { SpreadPlayingCard } from './characterSpreadCards';
import ChoiceList from './ChoiceList';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { Act, type ClinicAct } from './PatientClinic';

export interface JourneyStartProps {
  status: SceneStatus;
  /** Where the road begins. */
  here: string[];
  told: string[];
  /** Why the last press did not lead anywhere. */
  message?: string;
  destination: {
    byHand: boolean;
    card: SpreadPlayingCard | null;
    faceSrc?: string;
    title: string;
    detail: string;
    options: ChoiceOption[];
    picked?: { id: string; name: string; detail: string };
    /** No saved road tells how far it is: the player has to look at the map. */
    unmeasured?: string;
    onTurn: () => void;
    onByHand: (byHand: boolean) => void;
    onPick: (id: string) => void;
    onUnpick: () => void;
    onMeasured: () => void;
    onOpenMap: () => void;
  };
  /** `onSettled` hears the text once writing stops, so that it is still here after a look elsewhere. */
  reason: { value: string; ideas: string[]; onChange: (value: string) => void; onSettled: (value: string) => void };
  goal: {
    byHand: boolean;
    card: SpreadPlayingCard | null;
    faceSrc?: string;
    title: string;
    purpose: string;
    text: string;
    note?: string;
    options: ChoiceOption[];
    value: string;
    own: { title: string; requirement: string };
    onTurn: () => void;
    onByHand: (byHand: boolean) => void;
    onPick: (value: string) => void;
    onOwn: (own: { title: string; requirement: string }) => void;
  };
  /** What travelling helpers want to know before the road, already answered with last time's answer. */
  helpers: Array<{ id: string; title: string; missing: string; options: ChoiceOption[]; value: string; onChange: (value: string) => void }>;
  deadline: { lines: string[]; reflection: string; onReflection: (value: string) => void };
  /** Other things that can be done at home first. */
  before: ClinicAct[];
  extras?: ReactNode;
  map: ReactNode;
  onClear?: () => void;
  onLeave: () => void;
}

function Helper({ helper }: { helper: JourneyStartProps['helpers'][number] }) {
  const [changing, setChanging] = useState(false);
  const picked = helper.options.find(option => option.value === helper.value);
  return <section className="journey-step" aria-label={helper.title}>
    <h3>{helper.title}</h3>
    {picked && !changing
      ? <Chosen onUndo={() => setChanging(true)} undoLabel="바꾸기">{picked.label}</Chosen>
      : <ChoiceList decides label={helper.title} value={helper.value} options={helper.options} onChange={value => { helper.onChange(value); setChanging(false); }} />}
  </section>;
}

/**
 * Before a Journey, in the order the rulebook asks (p.18–21): where from, where to, why, what for, how
 * long. A card is turned or a place is picked by hand; what the app can work out is never asked.
 */
export default function JourneyStart(props: JourneyStartProps) {
  const { destination, goal, helpers, deadline } = props;
  // Typing stays in the page; the draft behind it is saved as it changes.
  const [reason, setReason] = useState(props.reason.value);
  const write = (value: string) => { setReason(value); props.reason.onChange(value); };
  const chosen = destination.byHand || Boolean(destination.card);
  const waiting = startWaiting({
    destination: destination.picked ? destination.unmeasured ? 'unmeasured' : 'set' : destination.card && !destination.byHand ? 'card' : 'none',
    reason,
    goal: goal.byHand ? goal.own.title.trim() && goal.own.requirement.trim() ? 'set' : 'unnamed' : goal.card ? 'set' : 'none',
    helpers: helpers.filter(helper => !helper.options.some(option => option.value === helper.value)).map(helper => helper.missing)
  });

  return <div className="clinic road journey-start">
    <div className="clinic__status"><SceneStatusLine status={props.status} /></div>
    <div className="road__spread">
      <section className="road__here" aria-label="떠나는 곳">
        <h3>새 여정을 떠나요</h3>
        <StoryLines lines={props.told} />
        {props.here.map(line => <p key={line}>{line}</p>)}
      </section>
      <div className="road__map">{props.map}</div>
      <div className="road__choices">
        <section className="journey-step" aria-labelledby="journey-start-where">
          <h3 id="journey-start-where">어디로 떠날까요?</h3>
          {destination.byHand ? <p>지도에 있는 곳이면 어디든 갈 수 있어요. 지도 밖으로 나가려면 전체 지도 가장자리에 표시를 만들어 골라요.</p>
            : <SpreadCard beside topic="목적지" page="p.19" card={destination.card} chosen={Boolean(destination.card)} faceSrc={destination.faceSrc}
              title={destination.title} detail={destination.detail} onTurn={destination.onTurn} />}
          {props.message && <p className="road__message" role="alert">{props.message}</p>}
          {destination.picked ? <>
            <Chosen onUndo={destination.onUnpick} undoLabel="다른 곳 고르기">{settleKoreanParticles(`${destination.picked.name}(으)로 가요`)}<small>{destination.picked.detail}</small></Chosen>
            {destination.unmeasured && <div className="journey-step__ask">
              <h4>{destination.unmeasured}</h4>
              <p>앱의 지도에는 여기까지 이어진 길이 없어서 거리를 셀 수 없어요. 지도에서 길을 세어 보고 알려 주세요.</p>
              <div className="road__acts">
                <button type="button" className="btn-cozy-secondary" onClick={destination.onMeasured}>네, 맞아요</button>
                <button type="button" className="btn-cozy-secondary" onClick={destination.onUnpick}>아니에요, 다른 곳을 고를게요</button>
                <button type="button" className="clinic__quiet" onClick={destination.onOpenMap}>전체 지도 열기</button>
              </div>
            </div>}
          </> : chosen && (destination.options.length > 0
            ? <div className="forage-places"><ChoiceList decides label="여정 목적지" value="" options={destination.options} onChange={destination.onPick} /></div>
            : <div className="road__acts">
              <p>지도에 이 카드와 맞는 곳이 없어요. 카드를 한 장 더 뒤집거나 직접 골라 주세요.</p>
              <button type="button" className="btn-cozy-secondary" onClick={destination.onTurn}>한 장 더 뒤집기</button>
            </div>)}
          <button type="button" className="clinic__quiet" onClick={() => destination.onByHand(!destination.byHand)}>
            {!destination.byHand ? '목적지를 직접 고르기' : destination.card ? '뒤집은 카드로 돌아가기' : '카드로 정하기'}
          </button>
        </section>

        <section className="journey-step" aria-labelledby="journey-start-why">
          <h3 id="journey-start-why">왜 떠나나요?</h3>
          {/* An idea may only replace another idea, never the player's own words. */}
          {(!reason.trim() || props.reason.ideas.includes(reason)) && <ChoiceList decides label="떠나는 까닭" value={reason} options={props.reason.ideas.map(idea => ({ value: idea, label: idea }))} onChange={value => { write(value); props.reason.onSettled(value); }} />}
          <label className="encounter-scene__memory"><span>한 줄이면 돼요</span>
            <textarea id="journey-start-reason" rows={2} value={reason} aria-required="true" placeholder="직접 적어도 좋아요" onChange={event => write(event.target.value)} onBlur={() => props.reason.onSettled(reason)} />
          </label>
        </section>

        <section className="journey-step" aria-labelledby="journey-start-what">
          <h3 id="journey-start-what">무엇을 이루고 싶나요?</h3>
          {goal.byHand ? <div className="journey-step__own">
            <label className="clinic__field">목표의 이름<input value={goal.own.title} onChange={event => goal.onOwn({ ...goal.own, title: event.target.value })} /></label>
            <label className="encounter-scene__memory"><span>무엇을 하면 이룬 건가요?</span>
              <textarea rows={2} value={goal.own.requirement} onChange={event => goal.onOwn({ ...goal.own, requirement: event.target.value })} />
            </label>
            <p>이루었는지는 여정이 끝날 때 스스로 정해요.</p>
          </div> : <SpreadCard beside topic="여정 목표" page="p.20" card={goal.card} chosen={Boolean(goal.card)} faceSrc={goal.faceSrc}
            title={goal.title} detail={<><p>{goal.purpose}</p><p><strong>{goal.text}</strong></p>{goal.note && <p>{goal.note}</p>}</>} onTurn={goal.onTurn}
            chooser={close => <ChoiceList decides label="여정 목표" value={goal.value} options={goal.options} onChange={value => { goal.onPick(value); close(); }} />} />}
          <button type="button" className="clinic__quiet" onClick={() => goal.onByHand(!goal.byHand)}>{!goal.byHand ? '나만의 목표 만들기' : goal.card ? '뒤집은 카드로 돌아가기' : '카드로 정하기'}</button>
        </section>

        {helpers.map(helper => <Helper key={helper.id} helper={helper} />)}

        <section className="journey-step" aria-labelledby="journey-start-when">
          <h3 id="journey-start-when">언제까지 닿아야 하나요?</h3>
          {deadline.lines.map(line => <p key={line}>{line}</p>)}
          <label className="encounter-scene__memory"><span>떠나는 마음을 남겨 둘까요?<small>비워 두어도 돼요</small></span>
            <textarea rows={2} value={deadline.reflection} onChange={event => deadline.onReflection(event.target.value)} />
          </label>
        </section>

        <footer className="journey-foot">
          <span id="journey-start-waiting" role="status">{waiting.length > 0 ? `아직 정하지 않은 것: ${waiting.join(', ')}` : '떠날 준비가 끝났어요. 첫날 길은 다음 장면에서 골라요.'}</span>
          <button type="button" className="btn-cozy-primary" disabled={waiting.length > 0} aria-describedby="journey-start-waiting" onClick={props.onLeave}>
            {destination.picked ? settleKoreanParticles(`${destination.picked.name}(으)로 떠나기`) : '떠나기'}
          </button>
          {props.onClear && <AskOnce label="준비한 것 지우기" question="여기서 고른 목적지와 목표, 적은 글을 모두 지울까요?" yes="모두 지우기" onYes={props.onClear} />}
        </footer>

        {props.before.length > 0 && <section className="journey-step" aria-label="떠나기 전에 할 수 있는 일">
          <h4>떠나기 전에 들를 곳이 있나요?</h4>
          {props.before.map(act => <Act key={act.label} act={act} />)}
        </section>}
        {props.extras}
      </div>
    </div>
  </div>;
}
