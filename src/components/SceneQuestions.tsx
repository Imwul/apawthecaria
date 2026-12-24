import { useState, type ReactNode } from 'react';
import type { SceneQuestion } from '../encounterDecisions';
import ChoiceList from './ChoiceList';
import { RuleTagText } from './RuleTag';

/** Writing is handed over on leaving the field, so Korean composition is never cut short. */
function QuestionText({ question, onAnswer }: { question: SceneQuestion; onAnswer: (value: string) => void }) {
  const [value, setValue] = useState(question.value);
  const shared = {
    'aria-label': question.label,
    value,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setValue(event.target.value);
      // The last button must wake up while the player is still in the field.
      if (!(event.nativeEvent as InputEvent).isComposing) onAnswer(event.target.value);
    },
    onBlur: () => { if (value !== question.value) onAnswer(value); }
  };
  return question.kind === 'number'
    ? <input type="number" inputMode="numeric" min={1} {...shared} />
    : <input type="text" {...shared} onCompositionEnd={event => onAnswer(event.currentTarget.value)} />;
}

function PlaceList({ question, onAnswer }: { question: SceneQuestion; onAnswer: (value: string) => void }) {
  const [wide, setWide] = useState(false);
  const farther = question.farther || [];
  const pickedFar = farther.some(option => option.value === question.value);
  const options = wide || pickedFar ? [...question.options, ...farther] : question.options;
  return <>
    <ChoiceList label={question.label} options={options} value={question.kind === 'several' ? question.values || [] : question.value} onChange={onAnswer} />
    {farther.length > 0 && !wide && !pickedFar && <button type="button" className="encounter-scene__undo" onClick={() => setWide(true)}>더 먼 곳도 보기</button>}
  </>;
}

/** What the printed result leaves to the player, asked one under the other in the scene itself. */
export function SceneQuestions({ questions, needed, onAnswer }: {
  questions: readonly SceneQuestion[];
  /** What the Patient still needs, shown right above a list of Parts. */
  needed?: ReactNode;
  onAnswer: (question: SceneQuestion, value: string) => void;
}) {
  return <>{questions.map(question => <section key={question.id} className="encounter-scene__question">
    <h3>{question.label}</h3>
    {question.help && <div className="encounter-scene__help"><RuleTagText text={question.help} /></div>}
    {question.emptyReason && question.options.length > 0 && <div className="encounter-scene__notice">{question.emptyReason}</div>}
    {question.reagents && needed}
    {question.kind === 'number' || question.kind === 'text'
      ? <QuestionText question={question} onAnswer={value => onAnswer(question, value)} />
      : question.options.length > 0
        ? <PlaceList question={question} onAnswer={value => onAnswer(question, value)} />
        : <p className="encounter-scene__notice">{question.emptyReason || '고를 수 있는 것이 없어요.'}</p>}
  </section>)}</>;
}
