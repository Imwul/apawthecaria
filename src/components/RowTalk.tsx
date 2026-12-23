import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RowQuestion, RowTalkView } from '../rowTalk';
import { StoryLines } from './CareParts';
import ChoiceList from './ChoiceList';
import { SceneCards, type EncounterSceneProps } from './EncounterScene';
import { PROMPT_DECLINED, ScenePromptBox } from './ScenePromptBox';
import { RuleTagText } from './RuleTag';

/** The player's own words about what just happened, kept with that Journal entry exactly as written. */
export function RememberHere({ label, onKeep }: { label: string; onKeep: (text: string) => void }) {
  const [text, setText] = useState('');
  const [kept, setKept] = useState('');
  return <div className="row-talk__memory">
    <label className="encounter-scene__memory"><span>{label}<small>안 써도 괜찮아요</small></span>
      <textarea rows={2} value={text} onChange={event => setText(event.target.value)} />
    </label>
    {text.trim() && text !== kept && <button type="button" className="btn-cozy-secondary" onClick={() => { onKeep(text); setKept(text); }}>일지에 남기기</button>}
    {kept && text === kept && <p role="status">일지에 남겼어요.</p>}
  </div>;
}

function Several({ question, onAnswer }: { question: RowQuestion & { several: NonNullable<RowQuestion['several']> }; onAnswer: (value: string) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const { several } = question;
  const counts = question.options.flatMap(option => {
    const count = picked.filter(value => value === option.value).length;
    return count > 0 ? [{ option, count }] : [];
  });
  const problem = several.problem?.(picked) || '';
  return <section className="encounter-scene__question">
    <h3>{question.message || question.title}</h3>
    <ChoiceList
      label={question.title} decides={several.repeat} value={several.repeat ? '' : picked}
      options={question.options.map(option => {
        const full = several.repeat || !picked.includes(option.value) ? several.full?.(option.value, picked) : '';
        return full ? { ...option, disabled: true, disabledReason: full } : option;
      })}
      onChange={value => setPicked(now => several.repeat || !now.includes(value) ? [...now, value] : now.filter(row => row !== value))}
    />
    {several.repeat && counts.length > 0 && <ul className="row-talk__basket" aria-label="고른 것">
      {counts.map(({ option, count }) => <li key={option.value}>
        <span>{option.label.split(' · ')[0]} {count}개</span>
        <button type="button" className="clinic__quiet" onClick={() => setPicked(now => now.filter((_, index) => index !== now.lastIndexOf(option.value)))}>하나 빼기</button>
      </li>)}
    </ul>}
    <div className="row-talk__done">
      <button type="button" className="btn-cozy-primary" disabled={picked.length === 0 || Boolean(problem)} onClick={() => onAnswer(JSON.stringify(picked))}>{several.done}</button>
      {several.none && picked.length === 0 && <button type="button" className="btn-cozy-secondary" onClick={() => onAnswer('[]')}>{several.none}</button>}
      <span role="status"><RuleTagText text={picked.length > 0 && problem ? problem : several.tally(picked)} /></span>
    </div>
  </section>;
}

export interface RowTalkActions {
  onAnswer: (value: string | null) => void;
  onAgain: () => void;
  onStop: () => void;
  onRemember: (journalId: string, text: string) => void;
}

/** The rest of a press, right under the press: what was answered, what is asked, what came of it. */
export function RowTalkPanel({ view, needed, cardImage, onAnswer, onAgain, onStop, onRemember }: RowTalkActions & {
  view: RowTalkView;
  needed?: ReactNode;
  cardImage: EncounterSceneProps['cardImage'];
}) {
  const panel = useRef<HTMLDivElement>(null);
  const { question, trail, lines, problem, memory } = view;
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }); }, [question, lines, problem]);
  if (!question && !lines.length && !problem) return null;
  // Once a card is turned the answers before it stand.
  const turned = Boolean(question?.cards?.length);
  // An answer that already says no needs no second way out beside it.
  const refusable = Boolean(question?.options.some(option => option.value === PROMPT_DECLINED));
  return <div ref={panel} className="row-talk">
    {question && trail.length > 0 && <ul className="row-talk__trail" aria-label="고른 것">{trail.map((line, index) => <li key={index}><span aria-hidden="true">✓</span> <RuleTagText text={line} /></li>)}</ul>}
    {question?.cards && <SceneCards cards={question.cards.map(card => ({ ...card, mine: false }))} cardImage={cardImage} />}
    {question && (question.several
      ? <Several key={question.title} question={{ ...question, several: question.several }} onAnswer={onAnswer} />
      : <ScenePromptBox key={question.title} prompt={question} needed={needed} onPrompt={onAnswer} />)}
    {question && (!refusable || trail.length > 0) && <div className="row-talk__back">
      {trail.length > 0 && !turned && <button type="button" className="clinic__quiet" onClick={onAgain}>처음부터 다시 고르기</button>}
      {!refusable && <button type="button" className="clinic__quiet" onClick={onStop}>{turned ? '나중에 고르기' : '그만두기'}</button>}
    </div>}
    {problem && <p className="road__message" role="alert">{problem}</p>}
    {lines.length > 0 && <div role="status"><StoryLines lines={lines} /></div>}
    {memory && <RememberHere key={memory.journalId} label={memory.label} onKeep={text => onRemember(memory.journalId, text)} />}
  </div>;
}
