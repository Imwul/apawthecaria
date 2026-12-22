import { useState } from 'react';
import ChoiceList from './ChoiceList';
import { TRINKET_TABLE, trinketNameFromRows, trinketTableRow } from '../rules/almanackEngine';
import { SpreadCard, SpreadTag } from './CharacterSpread';
import { randomSpreadCard, type SpreadPlayingCard } from './characterSpreadCards';
import { useDialogFocus } from './useDialogFocus';

/** p.56 trinket table as a small card spread: turn three cards, read the trinket, write its name tag. */

const COLUMNS = [
  { topic: '물건', rows: TRINKET_TABLE.objects },
  { topic: '재료', rows: TRINKET_TABLE.materials },
  { topic: '내력', rows: TRINKET_TABLE.origins }
] as const;

const ROW_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'M'];

interface Turned { card: SpreadPlayingCard | null; row: number }

export default function TrinketDialog({ title, receivedAs, cardFaceSrc, onCancel, onConfirm }: {
  title: string;
  /** Where the trinket came from, e.g. "치료 보상". */
  receivedAs?: string;
  cardFaceSrc: (card: SpreadPlayingCard) => string;
  onCancel: () => void;
  onConfirm: (trinket: { name: string; origin: string; story: string }) => void;
}) {
  const dialogRef = useDialogFocus<HTMLFormElement>(onCancel);
  const [turned, setTurned] = useState<(Turned | null)[]>([null, null, null]);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [story, setStory] = useState('');

  const place = (index: number, next: Turned) => setTurned(rows => rows.map((row, position) => position === index ? next : row));
  const turn = (index: number, card: SpreadPlayingCard) => place(index, { card, row: trinketTableRow(card) });
  const faceDown = [0, 1, 2].filter(index => !turned[index]);
  const turnAll = () => faceDown.forEach((index, order) => window.setTimeout(() => turn(index, randomSpreadCard()), order * 170));

  const [object, material, origin] = turned;
  const suggestedName = object && material ? trinketNameFromRows(object.row, material.row) : '';
  const name = typedName ?? suggestedName;
  const ready = Boolean(name.trim());

  return (
    <div className="phase4-modal-backdrop controlled-prompt-backdrop app-dialog-backdrop" role="presentation">
      <form
        ref={dialogRef}
        tabIndex={-1}
        className="phase4-modal controlled-prompt app-dialog trinket-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trinket-dialog-title"
        onSubmit={event => {
          event.preventDefault();
          if (ready) onConfirm({ name: name.trim(), origin: origin ? TRINKET_TABLE.origins[origin.row] : '', story: story.trim() });
        }}
      >
        <header className="app-dialog__header trinket-dialog__header">
          <div>
            <span className="app-dialog__kicker">장신구 영감표 · p.56{receivedAs ? ` · ${receivedAs}` : ''}</span>
            <h2 id="trinket-dialog-title">{title}</h2>
          </div>
          {faceDown.length > 0 && (
            <button type="button" className="origin-spread__turn-all" onClick={turnAll}>
              {faceDown.length === 3 ? '세 장 모두 뒤집기' : '남은 카드 뒤집기'}
            </button>
          )}
        </header>

        <div className="trinket-dialog__body">
          <div className="spread-row__cards trinket-dialog__cards">
            {COLUMNS.map((column, index) => {
              const current = turned[index];
              return (
                <SpreadCard
                  key={column.topic}
                  topic={column.topic}
                  page=""
                  card={current?.card || null}
                  chosen={Boolean(current)}
                  faceSrc={current?.card ? cardFaceSrc(current.card) : undefined}
                  title={current ? column.rows[current.row] : undefined}
                  onTurn={() => turn(index, randomSpreadCard())}
                  onPhysical={card => turn(index, card)}
                  chooser={
                    <ChoiceList
                      label={`${column.topic} 고르기`}
                      value={current ? String(current.row) : ''}
                      onChange={picked => place(index, { card: null, row: Number(picked) })}
                      options={column.rows.map((row, position) => ({ value: String(position), label: `${ROW_LABELS[position]} · ${row}` }))}
                    />
                  }
                />
              );
            })}
          </div>

          <SpreadTag kicker="장신구 이름표">
            <label className="spread-tag__field spread-tag__field--name">
              <span>이름</span>
              <input
                type="text"
                maxLength={80}
                value={name}
                placeholder="카드를 뒤집거나 직접 적어요"
                onChange={event => setTypedName(event.target.value)}
              />
            </label>
            <label className="spread-tag__field">
              <span>왜 간직하나요? (선택)</span>
              <textarea rows={2} value={story} onChange={event => setStory(event.target.value)} />
            </label>
          </SpreadTag>
        </div>

        <footer className="controlled-prompt__actions app-dialog__actions">
          <button type="button" onClick={onCancel}>나중에 정하기</button>
          <button type="submit" className="app-dialog__primary" disabled={!ready}>이 이름으로 간직하기</button>
        </footer>
      </form>
    </div>
  );
}
