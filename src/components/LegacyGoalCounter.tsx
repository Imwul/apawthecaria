import { useState } from 'react';
import { localizeRegionLabel } from '../localization/gameplayKo';

const REGIONS = ['Bog', 'Forest', 'Loch', 'Meadow', 'Mountain', 'Wilds'];
const BY_REGION = ['영감 수집', '신선한 영감', '방랑벽'];

/** Journeys begun in the oldest saves have no record to count from, so their goal is still counted by hand. */
export function LegacyGoalCounter({ title, met, count, regions, onCount, onRegions }: {
  title: string; met: boolean; count: number; regions: readonly string[];
  onCount: (count: number) => void; onRegions: (regions: string[]) => void;
}) {
  const [region, setRegion] = useState('');
  return <section className="legacy-goal" aria-label="옛 기록의 여정 목표">
    <h4>여정 목표 직접 세기</h4>
    <p>{title || '이름 없는 목표'} · {met ? '채웠어요' : '아직 채우지 못했어요'}</p>
    {BY_REGION.includes(title) ? <>
      <p>세어 둔 지역 {new Set(regions).size}곳</p>
      <div className="legacy-goal__row">
        {regions.map((name, index) => <button key={`${name}:${index}`} type="button" className="btn-cozy-secondary" aria-label={`${localizeRegionLabel(name)} 지우기`}
          onClick={() => onRegions(regions.filter((_, at) => at !== index))}>{localizeRegionLabel(name)} ✕</button>)}
      </div>
      <div className="legacy-goal__row">
        <label>더할 지역 <select value={region} onChange={event => setRegion(event.target.value)}>
          <option value="">지역 고르기</option>
          {REGIONS.filter(name => !regions.includes(name)).map(name => <option key={name} value={name}>{localizeRegionLabel(name)}</option>)}
        </select></label>
        <button type="button" className="btn-cozy-secondary" disabled={!region} onClick={() => { onRegions([...regions, region]); setRegion(''); }}>더하기</button>
      </div>
    </> : <div className="legacy-goal__row">
      <button type="button" className="btn-cozy-secondary" disabled={count <= 0} onClick={() => onCount(count - 1)}>하나 빼기</button>
      <strong>{count}</strong>
      <button type="button" className="btn-cozy-secondary" onClick={() => onCount(count + 1)}>하나 더하기</button>
    </div>}
  </section>;
}
