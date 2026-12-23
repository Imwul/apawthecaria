import { furnishingsRewardWords, type FurnishingWanted } from '../furnishings';

/** What the Behemoth waits for and what it pays now (p.125), kept at the top of every page of the errand. */
export default function FurnishingsNeeds({ wanted, timer }: { wanted: readonly FurnishingWanted[]; timer: number }) {
  return <div className="needed-effects" role="note" aria-label="큰짐승이 기다리는 재료">
    <div className="needed-effects__row">
      <b>필요한 희귀도</b>
      {wanted.map(row => <span key={row.place}>{row.place}번째 <strong>{row.rarity}</strong>{row.inBag && <span role="img" aria-label="가방에 있음"> ✓</span>}</span>)}
    </div>
    <div className="needed-effects__row">
      <b>지난 시간 {timer}시간</b>
      <span>지금 건네면 {furnishingsRewardWords(timer)}</span>
    </div>
  </div>;
}
