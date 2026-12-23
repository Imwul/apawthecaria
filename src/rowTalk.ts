import type { ChoiceOption } from './choiceLayout';
import type { ScenePrompt } from './components/ScenePromptBox';

/** Several answers to one question, such as what goes into a parcel. */
export interface SeveralAnswers {
  /** The same thing may be picked more than once. */
  repeat?: boolean;
  /** What still stands in the way of these answers. */
  problem?: (picked: readonly string[]) => string;
  /** What one more of this would break. */
  full?: (value: string, picked: readonly string[]) => string;
  /** How far along the picking is. */
  tally: (picked: readonly string[]) => string;
  done: string;
  /** Said by the press that goes on with nothing picked, where that is allowed. */
  none?: string;
}

export interface RowQuestion extends ScenePrompt { several?: SeveralAnswers }

/** What the player may write about once something is settled, and the Journal entry it goes to. */
export interface RowMemory { journalId: string; label: string }

export interface RowTalkView {
  place: string;
  /** Answers given so far, in the words they were given. */
  trail: string[];
  question: RowQuestion | null;
  lines: string[];
  problem: string;
  memory?: RowMemory;
}

const answerInWords = (question: RowQuestion, value: string): string => {
  const picked = question.several ? JSON.parse(value) as string[] : [value];
  if (!question.options.length) return picked.join(', ');
  const counts = new Map<string, number>();
  picked.forEach(id => counts.set(id, (counts.get(id) || 0) + 1));
  return [...counts].map(([id, count]) => {
    const option = question.options.find((row: ChoiceOption) => row.value === id);
    return `${(option?.label || id).split(' · ')[0]}${count > 1 ? ` ${count}개` : ''}`;
  }).join(', ');
};

/**
 * One press and everything that follows from it, held where the press was made: the questions it still
 * needs, the answers given, and what came of it. Starting another one lets go of the first.
 */
export class RowTalk {
  view: RowTalkView | null = null;
  private settle: ((value: string | null) => void) | null = null;
  private act: (() => unknown) | null = null;
  private readonly show: (view: RowTalkView | null) => void;

  constructor(show: (view: RowTalkView | null) => void) { this.show = show; }

  private put(view: RowTalkView | null) {
    this.view = view;
    this.show(view);
  }

  private letGo() {
    const settle = this.settle;
    this.settle = null;
    settle?.(null);
  }

  at(place: string, act: () => unknown) {
    this.letGo();
    this.act = act;
    this.put({ place, trail: [], question: null, lines: [], problem: '' });
    void act();
  }

  ask(question: RowQuestion): Promise<string | null> {
    this.letGo();
    const { place = '', trail = [] } = this.view || {};
    this.put({ place, trail, question, lines: [], problem: '' });
    return new Promise(resolve => { this.settle = resolve; });
  }

  async askSeveral(question: RowQuestion & { several: SeveralAnswers }): Promise<string[] | null> {
    const answer = await this.ask(question);
    return answer === null ? null : JSON.parse(answer) as string[];
  }

  answer(value: string | null) {
    const { settle, view } = this;
    if (!settle || !view?.question) return;
    this.settle = null;
    if (value === null) this.put(null);
    else this.put({ ...view, trail: [...view.trail, answerInWords(view.question, value)], question: null });
    settle(value);
  }

  /** From the first question, as long as nothing has been paid or drawn. */
  again() {
    if (this.view && this.act) this.at(this.view.place, this.act);
  }

  stop() {
    this.letGo();
    this.put(null);
  }

  tell(lines: string[], memory?: RowMemory) {
    this.put({ place: this.view?.place || '', trail: [], question: null, lines, problem: '', memory });
  }

  refuse(problem: string) {
    this.put({ place: this.view?.place || '', trail: [], question: null, lines: [], problem });
  }
}
