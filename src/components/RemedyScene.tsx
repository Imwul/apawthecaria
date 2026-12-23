import { useRef, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import ChoiceList from './ChoiceList';
import { SceneCards, type ScenePrepared, type SceneStatus } from './EncounterScene';
import { RuleTagText } from './RuleTag';
import { CareWindow, Chosen, StoryLines } from './CareParts';

/** Something a Remedy may be made with, or a way of making it that is worth asking about. */
export interface RemedyExtra { id: string; option: ChoiceOption }

export interface RemedyBenchView {
  /** Parts carrying what the prescription asks for. */
  needed: ChoiceOption[];
  /** The rest of the Bag, which only changes the pay. */
  others: ChoiceOption[];
  picked: string[];
  extras: RemedyExtra[];
  extrasOn: string[];
  /** Combinations that worked before and are in the Bag again. */
  recipes: ChoiceOption[];
  /** Bad Idea: a grateful inventor works on one Tool (p.104). */
  inspiration?: { options: ChoiceOption[]; chosen: string };
  /** Printed conditions only the player can vouch for. */
  vouched: Array<{ id: string; text: string; done: boolean }>;
  /** What the app took out of the Bag to make it. */
  told: string[];
  /** What it would pay, once it is ready. */
  footNote: string;
  waiting: string;
}

export interface RemedyResultView {
  used: string;
  cards: NonNullable<ScenePrepared['cards']>;
  told: string[];
  /** Absent when there is only one way to be thanked. */
  thanks?: { options: ChoiceOption[]; chosen: string };
  story: string[];
  onUndo?: () => void;
  problem?: string;
}

export interface RemedySceneProps {
  title: string;
  ailment: string;
  status: SceneStatus;
  pinned?: ReactNode;
  cardImage: (suit: string, value: number) => string;
  bench: RemedyBenchView | null;
  result: RemedyResultView | null;
  note: string;
  onNote: (note: string) => void;
  onPart: (id: string) => void;
  onExtra: (id: string) => void;
  onRecipe: (id: string) => void;
  onInspiration: (id: string) => void;
  onVouch: (id: string) => void;
  onTreat: () => void;
  onThanks: (id: string) => void;
  onDone: (note: string) => void;
  /** With the note, once there is one to keep. */
  onLeave: (note?: string) => void;
  onOpenRulebook?: () => void;
}

/**
 * One Remedy, read downward: what goes in, what the Tools do by themselves, the cure, the thanks,
 * a line to remember it by. Nothing leaves the Bag before the last button.
 */
export default function RemedyScene(props: RemedySceneProps) {
  const { bench, result } = props;
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const frame = { page: result ? 36 : 33, status: props.status, pinned: props.pinned, onLeave: () => props.onLeave(noteRef.current?.value), onOpenRulebook: props.onOpenRulebook };
  if (result) {
    const { thanks } = result;
    const asking = Boolean(thanks && !thanks.chosen);
    return <CareWindow {...frame} kind="치료" title={props.title}
      waiting={asking ? '무엇으로 받을지 골라 주세요.' : result.problem}
      next={{ label: '다음', onPress: () => props.onDone(noteRef.current?.value ?? props.note) }}>
      <section className="care-scene__step" aria-live="polite">
        <Chosen onUndo={result.onUndo}>{result.used}</Chosen>
        {result.cards.length > 0 && <SceneCards cards={result.cards.map(card => ({ ...card, mine: false }))} cardImage={props.cardImage} />}
        <StoryLines lines={result.told} />
      </section>
      {thanks && <section className="care-scene__step">
        {asking ? <><h3>고마워하며 보답하려 해요. 어떻게 할까요?</h3>
          <ChoiceList decides label="보답 받기" value="" options={thanks.options} onChange={props.onThanks} /></>
          : <Chosen onUndo={() => props.onThanks('')}>{thanks.options.find(option => option.value === thanks.chosen)?.label.split(' — ')[0]}</Chosen>}
      </section>}
      {!asking && <StoryLines lines={result.story} />}
      {!asking && <label className="encounter-scene__memory">
        <span>남기고 싶은 기억 <small>비워도 괜찮아요</small></span>
        <textarea ref={noteRef} rows={2} defaultValue={props.note} onBlur={event => props.onNote(event.currentTarget.value)} />
      </label>}
    </CareWindow>;
  }
  if (!bench) return null;
  const parts = (label: string, options: ChoiceOption[]) => <ChoiceList label={label} value={bench.picked} options={options} onChange={props.onPart} />;
  return <CareWindow {...frame} kind="치료제 만들기" title={props.title}
    waiting={bench.waiting} footNote={bench.footNote} next={{ label: '치료하기', onPress: props.onTreat }}>
    {bench.recipes.length > 0 && <section className="care-scene__step">
      <h3>전에 잘 들었던 배합</h3>
      <ChoiceList decides label="전에 잘 들었던 배합" value="" options={bench.recipes} onChange={props.onRecipe} />
    </section>}
    <section className="care-scene__step">
      <h3>무엇으로 만들까요?</h3>
      {bench.needed.length > 0 ? parts('필요한 약효가 있는 재료', bench.needed) : <p>가방에 {props.ailment}에 듣는 재료가 아직 없어요.</p>}
    </section>
    {bench.others.length > 0 && <details className="foraging-scene__fold" open={bench.others.some(option => bench.picked.includes(option.value)) || undefined}>
      <summary>처방과 상관없는 재료 {bench.others.length}가지</summary>
      <p className="care-scene__help"><RuleTagText text="함께 넣으면 맛이 달라져요. [FAIR]가 [FOUL]보다 2 많을 때마다 장신구가 하나 늘고, 2 적을 때마다 하나 줄어요." /></p>
      {parts('처방과 상관없는 재료', bench.others)}
    </details>}
    {bench.extras.length > 0 && <section className="care-scene__step">
      <h3>이렇게도 할 수 있어요</h3>
      <ChoiceList label="만드는 방법" value={bench.extrasOn} options={bench.extras.map(extra => extra.option)} onChange={props.onExtra} />
    </section>}
    {bench.vouched.length > 0 && <section className="care-scene__step">
      <h3>이것도 갖추었나요?</h3>
      <ChoiceList label="갖춘 것" value={bench.vouched.filter(row => row.done).map(row => row.id)}
        options={bench.vouched.map(row => ({ value: row.id, label: row.text }))} onChange={props.onVouch} />
    </section>}
    {bench.inspiration && <section className="care-scene__step">
      <h3>나으면 발명가가 도구 하나를 손봐 준대요. 무엇을 맡길까요?</h3>
      <ChoiceList label="맡길 도구" value={bench.inspiration.chosen} options={bench.inspiration.options} onChange={props.onInspiration} />
    </section>}
    <StoryLines lines={bench.told} />
  </CareWindow>;
}
