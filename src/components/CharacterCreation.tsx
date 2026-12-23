import type { ChoiceOption } from '../choiceLayout';
import { settleKoreanParticles } from '../localization/koreanRuleTerms';
import AskOnce from './AskOnce';
import ChoiceList from './ChoiceList';
import { SpreadCard, SpreadTag } from './CharacterSpread';
import type { SpreadPlayingCard } from './characterSpreadCards';

export interface CreationCard {
  id: string;
  topic: string;
  page: string;
  card: SpreadPlayingCard | null;
  chosen: boolean;
  faceSrc?: string;
  title: string;
  detail: string;
  options: ChoiceOption[];
  value: string;
}

/** What can be written or chosen beside the cards. */
export type CreationField = 'name' | 'animal' | 'familiarName' | 'familiarAnimal' | 'resourcefulReagent' | 'ingenuitiveTool'
  | 'mementoNote' | 'originJournal' | 'familiarJournal' | 'relationshipJournal';

export interface CreationPerson {
  id: string;
  title: string;
  /** The first card says what kind of animal; the animal itself is named right under it. */
  cards: CreationCard[];
  animal: { field: CreationField; value: string; examples: string[] };
  name: { field: CreationField; value: string; placeholder: string };
  /** What the benefit card leaves to choose. */
  extra?: { title: string; field: CreationField; options: ChoiceOption[]; value: string };
}

export interface CreationNote { id: string; label: string; field: CreationField; value: string }

export interface CharacterCreationProps {
  titleId?: string;
  people: CreationPerson[];
  onTurn: (cardId: string) => void;
  onPick: (cardId: string, value: string) => void;
  onWrite: (field: CreationField, value: string) => void;
  onTurnAll?: () => void;
  faceDown: number;
  satchel: string;
  memento: CreationNote;
  notes: CreationNote[];
  /** Everything still missing, by name. */
  waiting: string[];
  onStartOver?: () => void;
  onDone: () => void;
}

type Write = CharacterCreationProps['onWrite'];

const Animal = ({ person, onWrite }: { person: CreationPerson; onWrite: Write }) => <div className="spread-slot__animal">
  <span>{person.title}는 어떤 동물인가요?</span>
  <div className="wizard-animal-choices">
    {person.animal.examples.map(option => <button key={option} type="button" aria-pressed={person.animal.value === option} onClick={() => onWrite(person.animal.field, option)}>{option}</button>)}
  </div>
  <label>다른 동물이라면
    <input value={person.animal.value} placeholder="직접 적어요" autoComplete="off" onChange={event => onWrite(person.animal.field, event.target.value)} />
  </label>
</div>;

const Note = ({ note, rows, onWrite }: { note: CreationNote; rows: number; onWrite: Write }) => <label className="origin-spread__note">
  <span>{note.label}</span>
  <textarea value={note.value} rows={rows} onChange={event => onWrite(note.field, event.target.value)} />
</label>;

/** The first page: two rows of three cards, each telling who sets out, then the satchel, then the road. */
export default function CharacterCreation({ titleId, people, onTurn, onPick, onWrite, onTurnAll, faceDown, satchel, memento, notes, waiting, onStartOver, onDone }: CharacterCreationProps) {
  const [self, familiar] = people.map(person => person.name.value.trim());
  return <>
    <header className="origin-spread__head">
      <div>
        <p className="origin-spread__kicker">첫 장</p>
        <h2 id={titleId}>여섯 장의 카드로 시작해요</h2>
        <p className="origin-spread__lede">엎어 둔 카드를 한 장씩 뒤집으면 약제사와 길동무의 이야기가 정해져요. 표에서 직접 골라도 괜찮아요.</p>
      </div>
      {onTurnAll && faceDown > 1 && <button type="button" className="origin-spread__turn-all" onClick={onTurnAll}>{faceDown === 6 ? '여섯 장 모두 뒤집기' : `남은 ${faceDown}장 모두 뒤집기`}</button>}
    </header>

    {people.map(person => <section key={person.id} className="spread-row" aria-labelledby={`spread-row-${person.id}`}>
      <h3 id={`spread-row-${person.id}`}>{person.title}</h3>
      <div className="spread-row__cards">
        {person.cards.map((card, index) => <SpreadCard
          key={card.id} topic={card.topic} page={card.page} card={card.card} chosen={card.chosen} faceSrc={card.faceSrc}
          title={card.title} detail={card.detail} onTurn={() => onTurn(card.id)}
          chooser={close => <ChoiceList decides label={`${person.title} ${card.topic}`} value={card.value} options={card.options} onChange={value => { onPick(card.id, value); close(); }} />}
        >{index === 0 && card.chosen && <Animal person={person} onWrite={onWrite} />}</SpreadCard>)}
      </div>
      <SpreadTag kicker={person.title}>
        <label className="spread-tag__field spread-tag__field--name">
          <span>이름</span>
          <input value={person.name.value} placeholder={person.name.placeholder} autoComplete="off" onChange={event => onWrite(person.name.field, event.target.value)} />
        </label>
      </SpreadTag>
      {person.extra && <div className="spread-row__extra">
        <h4>{person.extra.title}</h4>
        <p>여정을 떠날 때마다 바꿀 수 있어요.</p>
        <ChoiceList label={person.extra.title} value={person.extra.value} options={person.extra.options} onChange={value => onWrite(person.extra!.field, value)} />
      </div>}
    </section>)}

    <section className="origin-spread__satchel" aria-labelledby="spread-satchel">
      <h3 id="spread-satchel">가방에 챙긴 것</h3>
      <p className="origin-spread__gear">{satchel}</p>
      <Note note={memento} rows={2} onWrite={onWrite} />
      <details className="origin-spread__more">
        <summary>이야기를 더 남기기 <em>선택</em></summary>
        {notes.map(note => <Note key={note.id} note={note} rows={3} onWrite={onWrite} />)}
      </details>
    </section>

    <footer className="origin-spread__foot">
      <p className="origin-spread__remaining" role="status">
        {waiting.length === 0
          ? settleKoreanParticles(`${self}와(과) ${familiar}, 떠날 준비를 마쳤어요. 다음은 첫 여정이에요.`)
          : `아직 정하지 않은 것: ${waiting.join(', ')}`}
      </p>
      <button type="button" className="origin-spread__depart" onClick={onDone} disabled={waiting.length > 0}>이 모습으로 떠나기</button>
      {onStartOver && <AskOnce label="처음부터 다시" question="지금까지 뒤집은 카드와 적은 글을 모두 지울까요?" yes="모두 지우기" onYes={onStartOver} />}
    </footer>
  </>;
}
