import { useState, type ReactNode, type SyntheticEvent } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import { settleKoreanParticles } from '../localization/koreanRuleTerms';
import ChoiceList from './ChoiceList';
import { CareWindow, Chosen, StoryLines } from './CareParts';
import type { SceneStatus } from './EncounterScene';

export interface NewRoad { fromId: string; toId: string; kind: 'path' | 'waterway'; note: string }

const KINDS: ChoiceOption[] = [{ value: 'path', label: '걸어갈 길' }, { value: 'waterway', label: '헤엄쳐 갈 물길' }];

/** Exploring the Woods (p.41): two places, what joins them, and the find itself, on one page. */
export default function NewRoadScene({ status, near, places, joinable, map, onDraw, onClose, onOpenRulebook }: {
  status: SceneStatus;
  /** Where the last Journey ended. */
  near: string;
  /** Every place on the map, the closest ones first. */
  places: readonly ChoiceOption[];
  /** Places not joined to this one yet. */
  joinable: (fromId: string) => readonly ChoiceOption[];
  /** The map around here, with these places marked: the ends picked so far and the one being looked at. */
  map: (ends: string[], looked: string | null) => ReactNode;
  /** Saves the road. Gives back the story, or why it could not be drawn. */
  onDraw: (road: NewRoad) => { story?: string[]; problem?: string };
  onClose: () => void;
  onOpenRulebook?: () => void;
}) {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [kind, setKind] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [looked, setLooked] = useState<string | null>(null);
  const [story, setStory] = useState<string[] | null>(null);
  const look = (event: SyntheticEvent) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-choice]')?.dataset.choice;
    if (id && places.some(place => place.value === id)) setLooked(id);
  };
  const nameOf = (id: string) => places.find(place => place.value === id)?.label.split(' · ')[0] || id;
  const others = fromId ? joinable(fromId) : [];

  if (story) return <CareWindow kind="숲 탐험" page={41} title="새 길을 찾았어요" status={status} onLeave={onClose} leaveLabel="닫기" next={{ label: '다음', onPress: onClose }}>
    <StoryLines lines={story} />
  </CareWindow>;

  return <CareWindow wide
    kind="숲 탐험" page={41} title="새 길 찾기" status={status} onLeave={onClose} leaveLabel="그만두기" onOpenRulebook={onOpenRulebook}
    waiting={!fromId ? '길이 시작되는 곳을 골라 주세요.' : !toId ? '길이 닿는 곳을 골라 주세요.' : !kind ? '어떤 길인지 골라 주세요.' : undefined}
    footNote="누르면 지도에 길이 생기고 이번 휴식기 활동을 마쳐요."
    next={{ label: '이 길 그리기', onPress: () => {
      const result = onDraw({ fromId, toId, kind: kind as NewRoad['kind'], note: note.trim() ? note : '' });
      setProblem(result.problem || '');
      if (result.story) setStory(result.story);
    } }}
  >
    <div className="road__spread">
    <p className="encounter-scene__text">{settleKoreanParticles(`지난 여정이 끝난 ${near} 가까이에서 두 곳을 잇는 길을 찾아요. 얼마나 가까워야 하는지는 정해져 있지 않으니 지도를 보고 골라 주세요. 가까운 곳부터 놓여 있어요.`)}</p>
    <div className="road__map">{map([fromId, toId].filter(Boolean), looked)}</div>
    <div className="road__choices" onPointerOver={look} onFocus={look}>
    {fromId ? <Chosen onUndo={() => { setFromId(''); setToId(''); setKind(''); }}>{nameOf(fromId)}에서 시작해요</Chosen> : <section>
      <h3>어디에서 시작하나요?</h3>
      <ChoiceList decides label="길이 시작되는 곳" value="" options={places} onChange={setFromId} />
    </section>}
    {fromId && (toId ? <Chosen onUndo={() => { setToId(''); setKind(''); }}>{settleKoreanParticles(`${nameOf(toId)}(으)로 이어져요`)}</Chosen> : <section>
      <h3>어디로 이어지나요?</h3>
      {others.length > 0
        ? <ChoiceList decides label="길이 닿는 곳" value="" options={others} onChange={setToId} />
        : <p className="encounter-scene__text">이곳은 이미 모든 곳과 이어져 있어요. 다른 곳에서 시작해 주세요.</p>}
    </section>)}
    {toId && <section>
      <h3>어떤 길인가요?</h3>
      <ChoiceList label="길의 종류" value={kind} options={KINDS} onChange={setKind} />
    </section>}
    {toId && kind && <label className="encounter-scene__memory">
      <span>길에서 본 풍경과 동물<small>안 써도 괜찮아요</small></span>
      <textarea value={note} onChange={event => setNote(event.target.value)} />
    </label>}
    {problem && <p className="encounter-scene__notice" role="alert">{problem}</p>}
    </div></div>
  </CareWindow>;
}
