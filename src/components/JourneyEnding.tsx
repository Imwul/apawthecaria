import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { Chosen, StoryLines } from './CareParts';
import ChoiceList from './ChoiceList';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import MarkBox from './MarkBox';
import { RuleTagText } from './RuleTag';

/** Something the end of the Journey asks, answered right here. */
export interface EndingQuestion {
  id: string;
  title: string;
  text: string;
  options: ChoiceOption[];
  value: string;
  onAnswer: (value: string) => void;
}

export interface JourneyEndingProps {
  status: SceneStatus;
  title: string;
  arrival: string[];
  told: string[];
  message?: string;
  goal: { name: string; text: string; reason: string; standing: string; evidence: Array<{ id: string; text: string; done: boolean; byPlayer: boolean }> };
  /** The road behind, for looking back. */
  behind: { lines: string[]; memories: Array<{ id: string; title: string; text: string }> };
  options: ChoiceOption[];
  outcome?: { value: string; sentence: string; question: string };
  onOutcome: (value: string) => void;
  questions: EndingQuestion[];
  /** p.39, lasting marks a player may choose. */
  effects: ReactNode;
  memory: string;
  onMemory: (value: string) => void;
  onDone: () => void;
}

export function QuestionStep({ question }: { question: EndingQuestion }) {
  const [changing, setChanging] = useState(false);
  const picked = question.options.find(option => option.value === question.value);
  return <section className="journey-step" aria-label={question.title}>
    <h3>{question.title}</h3>
    <p><RuleTagText text={question.text} /></p>
    {picked && !changing
      ? <Chosen onUndo={() => setChanging(true)} undoLabel="바꾸기">{picked.label}</Chosen>
      : <ChoiceList decides label={question.title} value={question.value} options={question.options} onChange={value => { question.onAnswer(value); setChanging(false); }} />}
  </section>;
}

/** The last page of a Journey: arriving, what the road brought, the player's verdict, then rest (p.38). */
export default function JourneyEnding(props: JourneyEndingProps) {
  const { goal, behind, outcome, questions } = props;
  const [rethinking, setRethinking] = useState(false);
  const [memory, setMemory] = useState(props.memory);
  const waiting = !outcome || rethinking ? ['이 여정의 결말'] : questions.filter(question => !question.options.some(option => option.value === question.value)).map(question => question.title);

  return <div className="clinic road journey-ending">
    <div className="clinic__status"><SceneStatusLine status={props.status} /></div>
    <div className="journey-ending__spread">
      <section className="road__here" aria-label="닿은 곳">
        <h3>{props.title}</h3>
        <StoryLines lines={props.told} />
        {props.arrival.map(line => <p key={line}>{line}</p>)}
      </section>

      <div className="journey-ending__behind">
        <section className="journey-step" aria-labelledby="journey-ending-goal">
          <h4 id="journey-ending-goal">떠날 때 정한 목표</h4>
          <p><strong>{goal.name}</strong> <RuleTagText text={goal.text} /></p>
          {goal.standing && <p>{goal.standing}</p>}
          {goal.evidence.length > 1 && <ul className="journey-ending__evidence">{goal.evidence.map(row => <li key={row.id} className={row.done ? 'is-done' : undefined}><MarkBox on={row.done} /> <span><RuleTagText text={row.text} /><span className="sr-only">{row.done ? ' 이룸' : ' 못 이룸'}</span></span></li>)}</ul>}
          {goal.reason && <p className="clinic__note">떠난 까닭: {goal.reason}</p>}
        </section>
        {(behind.lines.length > 0 || behind.memories.length > 0) && <section className="journey-step" aria-labelledby="journey-ending-behind">
          <h4 id="journey-ending-behind">지나온 길</h4>
          <StoryLines lines={behind.lines} />
          {behind.memories.length > 0 && <details className="foraging-scene__fold">
            <summary>이 여정에서 적은 글 {behind.memories.length}편 다시 읽기</summary>
            <ul className="journey-ending__memories">{behind.memories.map(row => <li key={row.id}><strong>{row.title}</strong><p className="clinic__note">{row.text}</p></li>)}</ul>
          </details>}
        </section>}
      </div>

      <div className="road__choices">
        <section className="journey-step" aria-labelledby="journey-ending-ask">
          <h3 id="journey-ending-ask">이 여정은 어떻게 끝났나요?</h3>
          {outcome && !rethinking
            ? <Chosen onUndo={() => setRethinking(true)} undoLabel="다시 고르기">{outcome.sentence}</Chosen>
            : <><p>목표를 이루었는지는 스스로 정해요.</p>
              <ChoiceList decides label="여정의 결말" value={outcome?.value || ''} options={props.options} onChange={value => { props.onOutcome(value); setRethinking(false); }} /></>}
          {props.message && <p className="road__message" role="alert">{props.message}</p>}
        </section>

        {outcome && !rethinking && <>
          {questions.map(question => <QuestionStep key={question.id} question={question} />)}
          {props.effects}
          <label className="encounter-scene__memory"><span>이 여정을 기억해 둘까요?<small>비워 두어도 돼요</small></span>
            <small>{outcome.question}</small>
            <textarea id="journey-ending-memory" rows={4} value={memory} onChange={event => { setMemory(event.target.value); props.onMemory(event.target.value); }} />
          </label>
        </>}
        <footer className="journey-foot">
          <span id="journey-ending-waiting" role="status">{waiting.length > 0 ? `아직 정하지 않은 것: ${waiting.join(', ')}` : '이제 짐을 내려놓고 쉴 차례예요.'}</span>
          <button type="button" className="btn-cozy-primary" disabled={waiting.length > 0} aria-describedby="journey-ending-waiting" onClick={props.onDone}>여정을 마치기</button>
        </footer>
      </div>
    </div>
  </div>;
}

/** What the Journey left behind, once it is over. One way on. */
export function JourneyOver({ status, title, lines, memory, onRest }: { status: SceneStatus; title: string; lines: string[]; memory: string; onRest: () => void }) {
  return <div className="clinic road journey-over">
    <div className="clinic__status"><SceneStatusLine status={status} /></div>
    <section className="road__here" aria-label="여정의 끝"><h3>{title}</h3><StoryLines lines={lines} /></section>
    {memory.trim() && <blockquote className="clinic__note">{memory}</blockquote>}
    <footer className="journey-foot"><span>활동을 하나 하고 나면 계절이 지나고, 새 여정을 떠날 수 있어요.</span>
      <button type="button" className="btn-cozy-primary" onClick={onRest}>쉬러 가기</button></footer>
  </div>;
}
