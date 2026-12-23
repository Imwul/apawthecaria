import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import ChoiceList from './ChoiceList';

/** A question the rules ask half-way, such as which way to flee after winning. */
export interface ScenePrompt {
  title: string;
  message: string;
  options: ChoiceOption[];
  /** Cards turned on the way to this question; once there are any, the choice before it stands. */
  cards?: Array<{ suit: string; value: number; owner: string }>;
  /** Asked for words instead of a choice, such as a name; what it starts with. */
  field?: { label: string; value: string; /** More than a name: kept exactly as written, and this is what the button says. */ done?: string };
}

/** Pressed instead of an answer, for questions that may be turned down. */
export const PROMPT_DECLINED = '\u0000declined';

function PromptField({ field, onAnswer }: { field: NonNullable<ScenePrompt['field']>; onAnswer: (value: string) => void }) {
  const [value, setValue] = useState(field.value);
  if (field.done) return <>
    <textarea aria-label={field.label} value={value} onChange={event => setValue(event.target.value)} />
    <button type="button" className="encounter-scene__draw" disabled={!value.trim()} onClick={() => onAnswer(value)}>{field.done}</button>
  </>;
  return <>
    <input type="text" aria-label={field.label} value={value} onChange={event => setValue(event.target.value)} />
    <button type="button" className="encounter-scene__draw" disabled={!value.trim()} onClick={() => onAnswer(value.trim())}>이 이름으로 하기</button>
  </>;
}

export function ScenePromptBox({ prompt, needed, onPrompt }: { prompt: ScenePrompt; needed?: ReactNode; onPrompt: (value: string | null) => void }) {
  return <section className="encounter-scene__question">
    <h3>{prompt.message || prompt.title}</h3>
    {prompt.options.some(option => /\[[A-Z]+ \d/u.test(option.label)) && needed}
    {prompt.field
      ? <PromptField key={prompt.title} field={prompt.field} onAnswer={onPrompt} />
      : <ChoiceList decides label={prompt.title} value="" options={prompt.options} onChange={value => onPrompt(value === PROMPT_DECLINED ? null : value)} />}
  </section>;
}
