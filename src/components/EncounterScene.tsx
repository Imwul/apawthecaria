import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ManualEffectDraft } from '../rules';
import type { FollowUpCardPlan } from '../followUpCards';
import type { SecondaryDrawCard } from '../secondaryCardHistory';
import { cardName, contestVerdict, matchBranch, nameCards, type SceneChoice } from '../encounterScenePresentation';
import type { SceneAuto } from '../encounterSceneAsk';
import { missingAnswers, sceneQuestions, settleDecisions, type DecisionContext } from '../encounterDecisions';
import ChoiceList from './ChoiceList';
import FocusDialog from './FocusDialog';
import { RuleTagText } from './RuleTag';
import { SceneQuestions } from './SceneQuestions';
import { ScenePromptBox, type ScenePrompt } from './ScenePromptBox';

/** What the player weighs a choice against; stays in sight for as long as the scene is open. */
export interface SceneStatus {
  days: string;
  goal?: string;
  /** How far today goes and how far it still is. */
  road?: string;
  /** Paths ahead of a chasing Behemoth (p.118). */
  chase?: { text: string; urgent: boolean };
  timer?: { text: string; urgent: boolean };
  points?: string;
  bag?: { text: string; urgent: boolean };
  /** The same facts in full, for whoever presses the line. */
  more?: Array<{ label: string; lines: string[] }>;
}

/** One settled choice, worked out but not yet written to the journal. */
export interface ScenePrepared {
  /** What the printed result still leaves to the player. */
  draft: ManualEffectDraft | null;
  decisions: DecisionContext;
  /** Cards the result itself turned over, with whose they are. */
  cards?: Array<{ suit: string; value: number; owner: string }>;
  /** What the campaign would look like afterwards. Never saves anything. */
  preview: (draft: ManualEffectDraft | null) => { story: string[]; status: SceneStatus; problem?: string };
  /** Saves the result once. */
  commit: (draft: ManualEffectDraft | null, note: string, story: string[]) => void;
}

/** A race decided by the order in which the suits first turn up (p.196). */
export interface SceneRace {
  suit: string;
  run: () => { cards: SecondaryDrawCard[]; answer: (draft: ManualEffectDraft) => ManualEffectDraft; sentence: string };
}

export interface EncounterSceneProps {
  kind: string;
  page: number;
  title: string;
  text: string;
  card: SecondaryDrawCard | null;
  cardImage: (suit: string, value: number) => string;
  encounterId: string;
  status: SceneStatus;
  /** Kept with the facts above the scroll, such as the prescription. */
  pinned?: ReactNode;
  /** What led here, when the scene follows something done in the same window. */
  lead?: { lines: readonly string[]; cards?: NonNullable<ScenePrepared['cards']>; onUndo?: () => void };
  choices: SceneChoice[];
  /** The rules leave nothing to choose: this result happens by itself. */
  auto?: SceneAuto | null;
  /** A protection that is already in effect. */
  notice?: string;
  bagWeight: number;
  initial: { choiceId?: string; cards: SecondaryDrawCard[]; note: string };
  planFor: (choiceId: string | undefined, cards: readonly SecondaryDrawCard[]) => FollowUpCardPlan | null;
  drawCard: () => SecondaryDrawCard;
  /** Cards are kept the moment they are drawn, so closing the page never draws them again. */
  onCards: (choiceId: string | undefined, cards: SecondaryDrawCard[]) => void;
  /** Works out the result. 'draw' asks for one more card; null means it cannot be settled yet. */
  prepare: (choiceId: string | undefined, cards: SecondaryDrawCard[]) => Promise<ScenePrepared | 'draw' | null>;
  /** What the Patient still needs, for picking a Reagent Part. */
  needed?: ReactNode;
  prompt: ScenePrompt | null;
  onPrompt: (value: string | null) => void;
  /** Why the last attempt could not be settled. */
  message?: string;
  raceFor?: (draft: ManualEffectDraft) => SceneRace | null;
  onDraft?: (draft: ManualEffectDraft) => void;
  onNote: (note: string) => void;
  onLeave: (note: string) => void;
  onOpenRulebook?: () => void;
}

/** Judgement facts on one line, pinned above everything that scrolls. Pressed, it unfolds in its own place. */
export function SceneStatusLine({ status, pinned, children }: { status: SceneStatus; pinned?: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const facts = <>
    <span>{status.days}</span>
    {status.goal && <span>{status.goal}</span>}
    {status.timer && <span className={status.timer.urgent ? 'is-urgent' : undefined}>{status.timer.text}</span>}
    {status.points && <span>{status.points}</span>}
    {status.bag && <span className={status.bag.urgent ? 'is-urgent' : undefined}>{status.bag.text}</span>}
    {status.chase && <span className={status.chase.urgent ? 'is-urgent' : undefined}>{status.chase.text}</span>}
    {status.road && <span>{status.road}</span>}
  </>;
  return <div className="encounter-scene__status">
    {status.more && status.more.length > 0
      ? <button type="button" className="encounter-scene__facts" aria-expanded={open} title={open ? '접기' : '자세히 보기'} onClick={() => setOpen(!open)}>{facts}</button>
      : <div className="encounter-scene__facts" role="group" aria-label="지금 상황">{facts}</div>}
    {children}
    {open && <dl className="encounter-scene__more">
      {status.more?.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.lines.map(line => <span key={line}><RuleTagText text={line} /></span>)}</dd></div>)}
    </dl>}
    {pinned && <div className="encounter-scene__pinned">{pinned}</div>}
  </div>;
}

/** Cards laid on the table with the name of whoever drew them. */
export function SceneCards({ cards, cardImage }: { cards: ReturnType<typeof nameCards>; cardImage: EncounterSceneProps['cardImage'] }) {
  return <ul className="encounter-scene__cards" aria-label="뽑은 카드">
    {cards.map((card, index) => <li key={index} className={card.mine ? 'is-mine' : undefined}>
      <img src={cardImage(card.suit, card.value)} alt={`${card.owner ? `${card.owner} · ` : ''}${cardName(card)}`} />
      {card.owner && <span>{card.owner}</span>}
    </li>)}
  </ul>;
}

/**
 * One Encounter, read from top to bottom: the scene, the choices, what happened, what is still to be
 * decided, a line to remember it by, and one button onward. Nothing is saved before that button,
 * except cards that were drawn.
 */
export default function EncounterScene(props: EncounterSceneProps) {
  const { initial, choices, auto, encounterId, planFor, prompt } = props;
  const [chosenId, setChosenId] = useState<string | undefined>(initial.cards.length > 0 ? initial.choiceId : undefined);
  const [cards, setCards] = useState<SecondaryDrawCard[]>(initial.cards);
  const [prepared, setPrepared] = useState<ScenePrepared | null>(null);
  const [draft, setDraft] = useState<ManualEffectDraft | null>(null);
  const [race, setRace] = useState<{ cards: SecondaryDrawCard[]; sentence: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const turn = useRef(0);
  const committed = useRef(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });

  const settle = useCallback(async (choiceId: string | undefined, startCards: SecondaryDrawCard[], follow: boolean) => {
    const mine = turn.current += 1;
    const { planFor: plan, drawCard, onCards } = latest.current;
    setChosenId(choiceId);
    setPrepared(null);
    setDraft(null);
    let hand = startCards;
    const draw = () => { hand = [...hand, drawCard()]; };
    // Cards wait for a press: a scene that opens by itself never draws.
    for (let needed = plan(choiceId, hand); needed && !needed.optional && hand.length < needed.count; needed = plan(choiceId, hand)) draw();
    if (hand !== startCards) onCards(choiceId, hand);
    setCards(hand);
    for (;;) {
      const result = await latest.current.prepare(choiceId, hand);
      if (mine !== turn.current) return;
      if (result === 'draw') {
        draw();
        onCards(choiceId, hand);
        setCards(hand);
        continue;
      }
      setPrepared(result);
      setDraft(result?.draft ? settleDecisions(result.draft, result.decisions) : null);
      break;
    }
    if (follow) window.requestAnimationFrame(() => {
      outcomeRef.current?.focus({ preventScroll: true });
      outcomeRef.current?.scrollIntoView({ block: 'nearest' });
    });
  }, []);

  useEffect(() => {
    const resume = latest.current.initial.cards.length > 0;
    if (!resume && !latest.current.auto) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const start = latest.current;
      void settle(start.auto ? start.auto.id : start.initial.choiceId, start.initial.cards, false);
    });
    return () => { cancelled = true; turn.current += 1; };
  }, [settle]);

  const plan = planFor(chosenId, cards);
  const named = nameCards(cards, plan, encounterId);
  const chosen = choices.find(choice => choice.id === chosenId);
  const isSettling = Boolean(chosen || auto);
  const contest = contestVerdict(plan, named);
  const deciding = plan?.deciding.length ? plan.deciding : cards;
  const landed = chosen ? matchBranch(chosen.branches, plan && cards.length > plan.count ? cards.slice(-1) : deciding, contest ? contest.gap : null, { bagWeight: props.bagWeight }) : null;

  const questions = useMemo(() => draft && prepared ? sceneQuestions(draft, prepared.decisions) : [], [draft, prepared]);
  const raceReady = draft && !race ? props.raceFor?.(draft) || null : null;
  const missing = draft ? missingAnswers(questions) : [];
  const complete = Boolean(prepared) && missing.length === 0 && !raceReady && !prompt;
  const outcome = useMemo(() => complete && prepared ? prepared.preview(draft) : null, [complete, prepared, draft]);
  // The journal keeps the cards too: a result reads oddly without what decided it.
  const picked = questions.filter(question => question.told && question.value)
    .map(question => question.options.find(option => option.value === question.value)?.label || '')
    .filter(label => /[가-힣]/u.test(label) && !outcome?.story.some(line => line.includes(label)));
  const cardsSaid = [
    contest?.sentence || (cards.length > 0 ? `뽑은 카드 ${named.map(cardName).join(', ')}` : ''),
    cards.length > 0 && landed ? landed.then : '',
    ...picked,
    race?.sentence || ''
  ].filter(Boolean);
  const waiting = !isSettling ? '위에서 하나를 골라 주세요.'
    : prompt ? '위에서 하나를 골라 주세요.'
      : raceReady ? '경주를 지켜봐 주세요.'
        : missing[0] || outcome?.problem || '';

  const note = () => noteRef.current?.value ?? initial.note;
  const leave = () => { if (!saving && !race) props.onLeave(note()); };
  const turned = prepared?.cards || [];
  const canUndo = Boolean(chosen) && !auto && cards.length === 0 && turned.length === 0 && !prompt?.cards?.length && !race;
  const undo = () => {
    turn.current += 1;
    props.onPrompt(null);
    setChosenId(undefined);
    setPrepared(null);
    setDraft(null);
  };
  const change = (updater: (current: ManualEffectDraft) => ManualEffectDraft) => {
    if (!draft || !prepared) return;
    const next = settleDecisions(updater(draft), prepared.decisions);
    setDraft(next);
    props.onDraft?.(next);
  };

  return <FocusDialog label={props.kind} className="encounter-scene" onEscape={leave}>
    <SceneStatusLine status={outcome?.status || props.status} pinned={props.pinned}>
      {!race && <button type="button" className="encounter-scene__close" aria-label="나중에 이어 하기" title="나중에 이어 하기" onClick={leave}>✕</button>}
    </SceneStatusLine>

    {props.lead && <div className="encounter-scene__lead">
      <ul className="encounter-scene__story">{props.lead.lines.map(line => <li key={line}><RuleTagText text={line} /></li>)}</ul>
      {props.lead.onUndo && (!chosen || auto) && cards.length === 0 && turned.length === 0 && !race && !saving
        && <button type="button" className="encounter-scene__undo" onClick={props.lead.onUndo}>되돌리기</button>}
    </div>}
    {props.lead?.cards && props.lead.cards.length > 0 && <SceneCards cards={props.lead.cards.map(card => ({ ...card, mine: false }))} cardImage={props.cardImage} />}

    <div className="encounter-scene__head">
      {props.card && <img src={props.cardImage(props.card.suit, props.card.value)} alt={cardName(props.card)} />}
      <div>
        <span className="encounter-scene__kind">{props.kind}{props.onOpenRulebook && <>
          {' · '}<button type="button" onClick={props.onOpenRulebook}>룰북 {props.page}쪽</button>
        </>}</span>
        <h2>{props.title}</h2>
      </div>
    </div>

    <p className="encounter-scene__text"><RuleTagText text={props.text} /></p>
    {auto?.reason && <p className="encounter-scene__text"><strong><RuleTagText text={auto.reason} /></strong></p>}
    {auto?.action && <p className="encounter-scene__text"><strong>{auto.action}</strong> <RuleTagText text={auto.detail || ''} /></p>}
    {props.notice && <p className="encounter-scene__notice">{props.notice}</p>}

    {!isSettling && choices.length > 0 && <section aria-labelledby="encounter-scene-ask">
      <h3 id="encounter-scene-ask">어떻게 할까요?</h3>
      <ChoiceList
        decides
        label="어떻게 할까요?"
        value=""
        onChange={id => { void settle(id, cards, true); }}
        options={choices.map(choice => ({
          value: choice.id,
          label: choice.detail ? `${choice.action} — ${choice.detail}` : choice.action,
          lines: choice.branches,
          ...(choice.disabledReason ? { disabled: true, disabledReason: choice.disabledReason } : {})
        }))}
      />
    </section>}

    {isSettling && <div className="encounter-scene__outcome" ref={outcomeRef} tabIndex={-1} aria-live="polite">
      {chosen && <div className="encounter-scene__chosen">
        <div><strong><span aria-hidden="true">✓</span> {chosen.action}</strong>{cards.length === 0 && chosen.detail && <> <RuleTagText text={chosen.detail} /></>}</div>
        {canUndo && <button type="button" className="encounter-scene__undo" onClick={undo}>되돌리기</button>}
      </div>}
      {cards.length > 0 && <SceneCards cards={named} cardImage={props.cardImage} />}
      {contest && <p className="encounter-scene__verdict">{contest.sentence}</p>}
      {landed && <p className="encounter-scene__text">{!contest && <strong><RuleTagText text={landed.when} /></strong>} <RuleTagText text={landed.then} /></p>}
      {props.message && <p className="encounter-scene__notice" role="status"><RuleTagText text={props.message} /></p>}

      {prompt?.cards && prompt.cards.length > 0 && <SceneCards cards={prompt.cards.map(card => ({ ...card, mine: false }))} cardImage={props.cardImage} />}
      {prompt && <ScenePromptBox prompt={prompt} needed={props.needed} onPrompt={props.onPrompt} />}
      {draft && !race && <SceneQuestions questions={questions} needed={props.needed} onAnswer={(question, value) => change(question.answer(value))} />}
      {raceReady && missing.length === 0 && <button type="button" className="encounter-scene__draw" onClick={() => {
        const result = raceReady.run();
        setRace({ cards: result.cards, sentence: result.sentence });
        change(result.answer);
      }}>경주 지켜보기</button>}
      {race && <>
        <SceneCards cards={race.cards.map((card, index) => ({ ...card, owner: `${index + 1}위`, mine: false }))} cardImage={props.cardImage} />
        <p className="encounter-scene__verdict">{race.sentence}</p>
      </>}

      {turned.length > 0 && !prompt && <SceneCards cards={turned.map(card => ({ ...card, mine: false }))} cardImage={props.cardImage} />}
      {outcome && outcome.story.length > 0 && <ul className="encounter-scene__story">
        {outcome.story.map(line => <li key={line}><RuleTagText text={line} /></li>)}
      </ul>}
    </div>}

    {isSettling && <label className="encounter-scene__memory">
      <span>남기고 싶은 기억 <small>비워도 괜찮아요</small></span>
      <textarea ref={noteRef} rows={2} defaultValue={initial.note} onBlur={event => props.onNote(event.currentTarget.value)} />
    </label>}

    <footer className="encounter-scene__foot">
      {waiting && <span id="encounter-scene-waiting"><RuleTagText text={waiting} /></span>}
      <button
        type="button"
        className="btn-cozy-primary encounter-dialog__primary"
        disabled={saving || !complete || Boolean(outcome?.problem)}
        aria-describedby={waiting ? 'encounter-scene-waiting' : undefined}
        onClick={() => {
          if (!prepared || !outcome || committed.current) return;
          committed.current = true;
          setSaving(true);
          prepared.commit(draft, note(), [...cardsSaid, ...outcome.story]);
        }}
      >다음</button>
    </footer>
  </FocusDialog>;
}
