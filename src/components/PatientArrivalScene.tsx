import { useEffect, useRef, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { cardName } from '../encounterScenePresentation';
import type { ArrivalQuestion } from '../patientArrival';
import ChoiceList from './ChoiceList';
import { SceneCards, type SceneStatus } from './EncounterScene';
import { RuleTagText } from './RuleTag';
import { CareWindow, Chosen, SpeciesPicker, StoryLines } from './CareParts';

type Card = { suit: string; value: number };

/** Everything known so far about whoever came in, in the order it became known. */
export interface ArrivalView {
  question: ArrivalQuestion | null;
  personality: { card: Card; options: ChoiceOption[]; chosen: string };
  species?: { card: Card; group: string; options: string[]; chosen: string };
  /** Two cards the Clinic library turned, with what each would bring. */
  cards?: { cards: Card[]; options: ChoiceOption[]; chosen: string };
  ailments?: { options: ChoiceOption[]; chosen: string };
  diagnosis?: {
    cards: Array<Card & { owner: string }>;
    lines: string[];
    ailments: Array<{ id: string; name: string; severity: string; hours: number; recipe: string; text: string }>;
  };
  brandCare?: { options: ChoiceOption[]; chosen: string };
  /** Sent on at the door: nobody is left to name. */
  turnedAway?: boolean;
  /** What welcoming this Patient changes. */
  story: string[];
  problem?: string;
}

export interface PatientArrivalSceneProps {
  view: ArrivalView;
  status: SceneStatus;
  pinned?: ReactNode;
  cardImage: (suit: string, value: number) => string;
  words: { name: string; note: string };
  onAnswer: (question: ArrivalQuestion, value: string) => void;
  onWords: (words: { name: string; note: string }) => void;
  onLeave: () => void;
  onDone: () => void;
  onOpenRulebook?: () => void;
}

const WAITING: Record<ArrivalQuestion, string> = {
  personality: '어떤 첫인상인지 골라 주세요.',
  species: '어떤 동물인지 골라 주세요.',
  'ailment-card': '맡을 환자를 골라 주세요.',
  ailment: '맡을 질환을 골라 주세요.',
  'brand-care': '환자를 받을지 골라 주세요.'
};

function Turned({ card, settled, cardImage, children }: { card: Card; settled: boolean; cardImage: PatientArrivalSceneProps['cardImage']; children: ReactNode }) {
  return <div className={`care-scene__turned${settled ? ' is-settled' : ''}`}>
    <img src={cardImage(card.suit, card.value)} alt={cardName(card)} />
    <div>{children}</div>
  </div>;
}

/** One visit from the knock on the door to the first note, read downward (p.28-29). */
export default function PatientArrivalScene({ view, status, pinned, cardImage, words, onAnswer, onWords, onLeave, onDone, onOpenRulebook }: PatientArrivalSceneProps) {
  const steps = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const now = steps.current?.querySelector<HTMLElement>('[data-now]');
    now?.focus({ preventScroll: true });
    now?.scrollIntoView({ block: 'nearest' });
  }, [view.question]);

  const { question } = view;
  const answer = (value: string) => { if (question) onAnswer(question, value); };
  const here = (step: ArrivalQuestion | null) => question === step ? { 'data-now': '', tabIndex: -1 } : {};
  const chosenLabel = (part: { options: ChoiceOption[]; chosen: string }) => part.options.find(option => option.value === part.chosen)?.label || part.chosen;
  const ask = (label: string, options: ChoiceOption[]) => <ChoiceList decides label={label} value="" options={options} onChange={answer} />;

  return <CareWindow
    kind="환자 맞이" page={28} title="누군가 문을 두드려요"
    status={status} pinned={pinned}
    onLeave={onLeave} onOpenRulebook={onOpenRulebook}
    waiting={question ? WAITING[question] : view.problem}
    footNote={view.turnedAway ? '' : '이름과 처음 만난 장면도 적어 둘 수 있어요.'}
    next={{ label: '다음', onPress: onDone }}
  >
    <div ref={steps} className="care-scene__steps">
    <section className="care-scene__step" {...here('personality')}>
      <Turned settled={question !== 'personality'} card={view.personality.card} cardImage={cardImage}>
        {question === 'personality' ? <><h3>첫인상이 어떤가요?</h3>{ask('첫인상', view.personality.options)}</>
          : <Chosen>{chosenLabel(view.personality)} 첫인상이에요.</Chosen>}
      </Turned>
    </section>

    {view.species && <section className="care-scene__step" {...here('species')}>
      <Turned settled={question !== 'species'} card={view.species.card} cardImage={cardImage}>
        {question === 'species'
          ? <><h3>{view.species.group}이에요. 어떤 동물인가요?</h3><SpeciesPicker options={view.species.options} value="" onPick={answer} /></>
          : <Chosen>{view.species.group}, {view.species.chosen}</Chosen>}
      </Turned>
    </section>}

    {view.cards && <section className="care-scene__step" {...here('ailment-card')}>
      <SceneCards cards={view.cards.cards.map(card => ({ ...card, owner: '', mine: false }))} cardImage={cardImage} />
      {question === 'ailment-card' ? <><h3>도서관 기록 덕분에 둘 중에 고를 수 있어요. 누구를 맡을까요?</h3>{ask('맡을 환자', view.cards.options)}</>
        : <Chosen>{chosenLabel(view.cards)}</Chosen>}
    </section>}

    {view.ailments && <section className="care-scene__step" {...here('ailment')}>
      {question === 'ailment' ? <><h3>전령을 보내 두어서 맡을 질환을 고를 수 있어요.</h3>{ask('맡을 질환', view.ailments.options)}</>
        : <Chosen>{chosenLabel(view.ailments)}</Chosen>}
    </section>}

    {view.diagnosis && <section className="care-scene__step" aria-live="polite" {...here(null)}>
      {view.diagnosis.cards.length > 0 && <SceneCards cards={view.diagnosis.cards.map(card => ({ ...card, mine: false }))} cardImage={cardImage} />}
      <StoryLines lines={view.diagnosis.lines} />
      {view.diagnosis.ailments.map(ailment => <article key={ailment.id} className="care-scene__ailment">
        <h3>{ailment.name}</h3>
        <p>{ailment.severity} · {ailment.hours}시간 안에 치료해야 해요</p>
        <p>{ailment.text}</p>
        <p><b>필요 약효</b> <RuleTagText text={ailment.recipe} /></p>
      </article>)}
    </section>}

    {view.brandCare && <section className="care-scene__step" {...here('brand-care')}>
      {question === 'brand-care' ? <><h3>길드의 이름으로 온 환자예요. 받을까요?</h3>{ask('환자를 받을지', view.brandCare.options)}</>
        : <Chosen>{chosenLabel(view.brandCare)}</Chosen>}
    </section>}

    </div>
    {!question && <StoryLines lines={view.story} />}
    {!question && !view.turnedAway && <>
      <label className="encounter-scene__memory">
        <span>이름을 지어 줄까요? <small>나중에 정해도 괜찮아요</small></span>
        <input type="text" value={words.name} onChange={event => onWords({ ...words, name: event.target.value })} />
      </label>
      <label className="encounter-scene__memory">
        <span>처음 만난 장면 <small>비워도 괜찮아요</small></span>
        <textarea rows={2} value={words.note} onChange={event => onWords({ ...words, note: event.target.value })} />
      </label>
    </>}
  </CareWindow>;
}
