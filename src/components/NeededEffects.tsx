import type { RuleTag } from '../rules/types';
import { RuleTagBadge, RuleTagText } from './RuleTag';

export interface NeededEffectsRow {
  id: string;
  /** Shown only when the patient has more than one ailment left to treat. */
  ailment: string;
  recipe: string;
  /** What the bag already offers for this recipe, strongest Part per tag. */
  carried: { tag: RuleTag; value: number }[];
}

/** The prescription, kept at the top of every gathering window so nobody has to leave to reread it. */
export default function NeededEffects({ rows, foragingPoints }: { rows: readonly NeededEffectsRow[]; foragingPoints?: number }) {
  if (rows.length === 0) return null;
  return <div className="needed-effects" role="note" aria-label="환자에게 필요한 약효">
    {rows.map(row => <div key={row.id} className="needed-effects__row">
      <b>{rows.length > 1 ? row.ailment : '필요 약효'}</b>
      <RuleTagText text={row.recipe} />
      <span className="needed-effects__bag">
        가방에 {row.carried.length > 0
          ? row.carried.map(tag => <RuleTagBadge key={tag.tag} tag={tag.tag} value={tag.value} />)
          : <i>아직 없음</i>}
      </span>
    </div>)}
    {foragingPoints ? <span className="needed-effects__points">채집 포인트 <strong>{foragingPoints}</strong></span> : null}
  </div>;
}
