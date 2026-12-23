import { useId, useState, type ReactNode } from 'react';
import { isRedSuit, rankLabel, type SpreadPlayingCard } from './characterSpreadCards';

/** One card on the table: face down until it is pressed, then its result is written with it. */
export function SpreadCard({ topic, page, card, chosen, faceSrc, title, detail, beside = false, chooser, chooserLabel = '표에서 고르기', onTurn, children }: {
  topic: string;
  page: string;
  card: SpreadPlayingCard | null;
  /** The table result counts as decided (drawn, or picked by hand). */
  chosen: boolean;
  faceSrc?: string;
  title?: ReactNode;
  detail?: ReactNode;
  /** The words stand beside the card at every width, for a card that has the row to itself. */
  beside?: boolean;
  /** The by-hand picker, for a player who would rather choose than draw; `close` folds it again. */
  chooser?: (close: () => void) => ReactNode;
  chooserLabel?: string;
  onTurn: () => void;
  /** What this result still asks, right where it is read. */
  children?: ReactNode;
}) {
  const [choosing, setChoosing] = useState(false);
  const captionId = useId();
  const cardName = card ? `${card.suit}${rankLabel(card.value)}` : '';

  return (
    <div className={`spread-slot${beside ? ' spread-slot--beside' : ''}`} data-state={chosen ? 'up' : 'down'}>
      <button
        type="button"
        className="spread-card"
        onClick={() => { if (!chosen) onTurn(); }}
        aria-disabled={chosen}
        aria-describedby={captionId}
        aria-label={chosen ? `${topic} 카드 ${cardName || '직접 고름'}` : `${topic} 카드 뒤집기`}
      >
        <span className="spread-card__inner">
          <span className="spread-card__back" aria-hidden="true" />
          <span className="spread-card__face" aria-hidden="true">
            {card && faceSrc
              ? <img src={faceSrc} alt="" />
              : <span className="spread-card__by-hand">직접<br />골랐어요</span>}
          </span>
        </span>
      </button>

      <div className="spread-slot__caption">
        <div id={captionId} className="spread-slot__result">
          <p className="spread-slot__topic">
            {topic}
            {card && <span className={`spread-slot__pip${isRedSuit(card.suit) ? ' is-red' : ''}`}>{cardName}</span>}
            <span className="spread-slot__page">{page}</span>
          </p>
          {chosen ? (
            <>
              <strong className="spread-slot__title">{title}</strong>
              {detail && <div className="spread-slot__detail">{detail}</div>}
            </>
          ) : (
            <p className="spread-slot__hint">카드를 눌러 뒤집어요</p>
          )}
        </div>
        {children}
        {chooser && <div className="spread-slot__links">
          <button type="button" aria-expanded={choosing} onClick={() => setChoosing(open => !open)}>{choosing ? '접기' : chooserLabel}</button>
        </div>}
        {chooser && choosing && <div className="spread-slot__panel">{chooser(() => setChoosing(false))}</div>}
      </div>
    </div>
  );
}

/** The luggage tag of a person or a thing: what it is called. */
export function SpreadTag({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <div className="spread-tag">
      <p className="spread-tag__kicker">{kicker}</p>
      {children}
    </div>
  );
}
