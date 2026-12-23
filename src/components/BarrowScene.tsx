import type { ReactNode } from 'react';
import type { RowMemory, RowTalkView } from '../rowTalk';
import { StoryLines } from './CareParts';
import { SceneCards, SceneStatusLine, type EncounterSceneProps, type SceneStatus } from './EncounterScene';
import { RememberHere } from './RowTalk';
import { RuleTagText } from './RuleTag';
import TradeRows, { type TradeRow } from './TradeRows';

export interface BarrowSceneProps {
  status: SceneStatus;
  pinned?: ReactNode;
  cardImage: EncounterSceneProps['cardImage'];
  name: string;
  kind: string;
  page: number;
  onOpenRulebook: () => void;
  story: string[];
  /** What the player wrote about this place, exactly as written. */
  written?: string;
  memory?: RowMemory;
  cards: Array<{ suit: string; value: number; owner: string }>;
  told: string[];
  /** What the Challenge asks, and how far along it is. */
  challenge?: { title: string; lines: string[] };
  question?: string;
  rows: TradeRow[];
  /** The way on, once the Delve is over. */
  next?: { note: string; onPress: () => void };
  extras?: ReactNode;
  view: RowTalkView | null;
  talk: ReactNode;
  onRemember: (journalId: string, text: string) => void;
}

/** A Barrow (p.116–125) from its entrance to whatever one leaves it with. */
export default function BarrowScene(props: BarrowSceneProps) {
  return <div className="clinic road barrow-scene">
    <div className="clinic__status"><SceneStatusLine status={props.status} pinned={props.pinned} /></div>
    <section className="road__here" aria-label="고분">
      <span className="encounter-scene__kind">{props.kind} · <button type="button" className="clinic__quiet" onClick={props.onOpenRulebook}>룰북 {props.page}쪽</button></span>
      <h3>{props.name}</h3>
      {props.story.map(line => <p key={line}>{line}</p>)}
    </section>
    {props.written && <blockquote className="clinic__note">{props.written}</blockquote>}
    {props.challenge && <section className="journey-step" aria-label={props.challenge.title}>
      <h3>{props.challenge.title}</h3>
      {props.challenge.lines.map(line => <p key={line}><RuleTagText text={line} /></p>)}
    </section>}
    {props.cards.length > 0 && <SceneCards cards={props.cards.map(card => ({ ...card, mine: false }))} cardImage={props.cardImage} />}
    <StoryLines lines={props.told} />
    {props.memory && <RememberHere key={props.memory.journalId} label={props.memory.label} onKeep={text => props.onRemember(props.memory!.journalId, text)} />}
    {props.rows.length > 0 && <section className="journey-step" aria-label="고를 수 있는 일">
      {props.question && <h3>{props.question}</h3>}
      <TradeRows label="고를 수 있는 일" rows={props.rows} view={props.view} talk={props.talk} />
    </section>}
    {props.next && <footer className="journey-foot"><span>{props.next.note}</span>
      <button type="button" className="btn-cozy-primary" onClick={props.next.onPress}>다음</button></footer>}
    {props.extras}
  </div>;
}
