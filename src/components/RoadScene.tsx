import { useState } from 'react';
import { cardName } from '../encounterScenePresentation';
import { CareWindow, StoryLines } from './CareParts';
import { SceneCards, type SceneStatus } from './EncounterScene';
import { ScenePromptBox, type ScenePrompt } from './ScenePromptBox';

export interface RoadSceneProps {
  title: string;
  page: number;
  status: SceneStatus;
  /** What has happened on the way so far. */
  told: readonly string[];
  cards: ReadonlyArray<{ suit: string; value: number; /** The Encounter this card stands for. */ about?: { title: string; text: string } }>;
  cardImage: (suit: string, value: number) => string;
  /** Set while two cards lie on the table and one of them has to be picked. */
  onPickCard?: (index: number) => void;
  prompt: ScenePrompt | null;
  onPrompt: (value: string | null) => void;
  /** Turning back; gone once a card has been turned. */
  onLeave?: () => void;
  /** The road is behind: a line to remember it by, and on. */
  onDone?: (note: string) => void;
  onOpenRulebook?: () => void;
}

/** What the road asks between setting out and arriving, in one window. */
export default function RoadScene(props: RoadSceneProps) {
  const { cards, cardImage, prompt, onDone } = props;
  const [note, setNote] = useState('');
  return <CareWindow
    kind="길 위에서" page={props.page} title={props.title} status={props.status}
    onLeave={props.onLeave} leaveLabel="아직 떠나지 않기" onOpenRulebook={props.onOpenRulebook}
    next={onDone && { label: '다음', onPress: () => onDone(note) }}
  >
    <StoryLines lines={props.told} />
    {props.onPickCard ? <section aria-label="쓸 카드 고르기">
      <h3>어느 카드의 일을 겪을까요?</h3>
      <div className="foraging-scene__pick road-scene__pick">
        {cards.map((card, index) => <button key={index} type="button" onClick={() => props.onPickCard!(index)}>
          <img src={cardImage(card.suit, card.value)} alt="" />
          <span>{cardName(card)}</span>
          {card.about && <><strong>{card.about.title}</strong><small>{card.about.text}</small></>}
        </button>)}
      </div>
    </section> : cards.length > 0 && <>
      <SceneCards cards={cards.map(card => ({ ...card, owner: '', mine: true }))} cardImage={cardImage} />
      {!onDone && cards[0].about && <div className="road-scene__about"><h3>{cards[0].about.title}</h3><p className="encounter-scene__text">{cards[0].about.text}</p></div>}
    </>}
    {prompt && !props.onPickCard && !onDone && <ScenePromptBox prompt={prompt} onPrompt={props.onPrompt} />}
    {onDone && <label className="encounter-scene__memory">
      <span>기억해 둘 이야기<small>안 써도 괜찮아요</small></span>
      <textarea value={note} placeholder="길에서 본 풍경이나 떠오른 생각을 적어 두세요." onChange={event => setNote(event.target.value)} />
    </label>}
  </CareWindow>;
}
