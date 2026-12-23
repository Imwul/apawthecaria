import { useState, type ReactNode } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { settleKoreanParticles } from '../localization/koreanRuleTerms';
import ChoiceList from './ChoiceList';
import ForagePlaces, { type ForagePlaceGroup } from './ForagePlaces';
import { StoryLines } from './CareParts';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';

export interface SellProps {
  items: ChoiceOption[];
  rewardFor: (ids: string[]) => { weight: string; trinkets: number };
  onSell: (ids: string[]) => void;
  /** Why nothing can be sold here, said instead of the list. */
  blocked?: string;
}

/** Oddments for Trinkets, by weight (p.37). */
export function SellOddments({ items, rewardFor, onSell, blocked }: SellProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const mine = picked.filter(id => items.some(item => item.value === id));
  const reward = rewardFor(mine);
  if (items.length === 0) return null;
  if (blocked) return <details className="foraging-scene__fold"><summary>쓰지 않을 물건 팔기</summary><p>{blocked}</p></details>;
  return <details className="foraging-scene__fold">
    <summary>쓰지 않을 물건 팔기</summary>
    <p title="무게를 모두 더해 반올림한 만큼 장신구를 받아요.">고른 물건의 무게만큼 장신구를 받아요. 판 물건은 돌아오지 않아요.</p>
    <ChoiceList label="팔 물건" value={mine} options={items}
      onChange={id => setPicked(mine.includes(id) ? mine.filter(row => row !== id) : [...mine, id])} />
    <div className="clinic__act">
      <button type="button" className="btn-cozy-secondary" disabled={reward.trinkets === 0} onClick={() => { onSell(mine); setPicked([]); }}>
        {reward.trinkets === 0 ? '팔기' : `장신구 ${reward.trinkets}개 받고 팔기`}
      </button>
      <span>{mine.length === 0 ? '팔 물건을 골라 주세요.' : `모두 합쳐 무게 ${reward.weight}${reward.trinkets === 0 ? '. 장신구 하나를 받기에는 아직 가벼워요.' : ''}`}</span>
    </div>
  </details>;
}

/** Knitting instead of gathering (p.64). Pressing a project finishes it. */
export function KnitProjects({ projects, onKnit }: { projects: ChoiceOption[]; onKnit: (id: string) => void }) {
  return projects.length === 0 ? null : <details className="foraging-scene__fold">
    <summary>뜨개질하기</summary>
    <p>고르면 바로 완성해요. 그만큼 모든 타이머가 줄어요.</p>
    <ChoiceList decides label="뜰 물건" value="" options={projects} onChange={onKnit} />
  </details>;
}

/** Nobody is being cared for: whoever knocks next, and a shelf of those who came before. */
export function ClinicDoor({ status, picture, told, lost, onLostSeen, resuming, blocked, onMeet, cured, missed }: {
  status: SceneStatus;
  picture: ReactNode;
  told: string[];
  /** Someone an older version of the app left unmourned. */
  lost: { name: string; consequence?: string } | null;
  onLostSeen: () => void;
  resuming: boolean;
  blocked?: string;
  onMeet: () => void;
  cured: string[];
  missed: string[];
}) {
  return <div className="clinic">
    <div className="clinic__status"><SceneStatusLine status={status} /></div>
    <StoryLines lines={told} />
    {lost && <section className="forage-places" aria-label="떠난 환자">
      <h4>{settleKoreanParticles(`${lost.name}은(는) 끝내 낫지 못했어요`)}</h4>
      {lost.consequence && <p>{lost.consequence}</p>}
      <div className="clinic__act"><button type="button" className="btn-cozy-secondary" onClick={onLostSeen}>침상을 치우고 보내 주기</button></div>
    </section>}
    <section className="clinic__who" aria-label="환자 맞이">
      <div>
        <h4>{resuming ? '문 앞에서 기다리고 있어요' : '문을 두드리는 소리가 나요'}</h4>
        <div className="clinic__act">
          <button type="button" className="btn-cozy-primary" disabled={Boolean(blocked)} onClick={onMeet}>{resuming ? '이어서 맞이하기' : '환자 만나기'}</button>
          {blocked && <span>{blocked}</span>}
        </div>
        {cured.length + missed.length > 0 && <details className="foraging-scene__fold"><summary>다녀간 동물들</summary>
          {cured.length > 0 && <><b>나아서 돌아갔어요</b><ul>{cured.map((line, index) => <li key={index}>{line}</li>)}</ul></>}
          {missed.length > 0 && <><b>고치지 못했어요</b><ul>{missed.map((line, index) => <li key={index}>{line}</li>)}</ul></>}
        </details>}
      </div>
      {picture}
    </section>
  </div>;
}

/** After the cure: what it brought, what the hours left over are good for, and the road (p.37). */
export default function LeavingStage({ hours, status, receipt, told, places, onGo, sell, knit, blocked, onLeave, onOpenArchive }: {
  hours: number;
  status: SceneStatus;
  receipt: string[];
  told: string[];
  places: readonly ForagePlaceGroup[];
  onGo: (id: string) => void;
  sell: SellProps;
  knit: Parameters<typeof KnitProjects>[0];
  blocked?: string;
  onLeave: () => void;
  onOpenArchive: () => void;
}) {
  return <section id="patient-scrounging-panel" className="clinic" tabIndex={-1} aria-label="길 떠나기 전">
    <div className="clinic__status"><SceneStatusLine status={status} /></div>
    <div>
      <StoryLines lines={receipt} />
      <button type="button" className="clinic__quiet" onClick={onOpenArchive}>환자 기록 보기</button>
    </div>
    <h4>남은 {hours}시간으로 무엇을 할까요?</h4>
    <StoryLines lines={told} />
    <ForagePlaces groups={places} onGo={onGo} />
    <KnitProjects {...knit} />
    <SellOddments {...sell} />
    <footer className="clinic__leave">
      <div className="clinic__act">
        <button type="button" className="btn-cozy-primary" disabled={Boolean(blocked)} onClick={onLeave}>길 떠나기</button>
        <span>{blocked || '남은 시간은 두고 떠나도 괜찮아요.'}</span>
      </div>
    </footer>
  </section>;
}
