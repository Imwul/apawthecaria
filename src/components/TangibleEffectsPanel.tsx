import { useMemo, useState, type ReactNode } from 'react';
import ChoiceList from './ChoiceList';

/**
 * p.39 Tangible Effects. The printed table is a menu of example consequences
 * the player may choose after a Journey; every cell is offered here so the
 * book is not needed. Cells that map onto campaign state are applied by App;
 * the rest are kept as a journal record with the printed wording.
 */

export type TangibleEffect =
  | { kind: 'retire' }
  | { kind: 'lose-trinkets'; amount: number }
  | { kind: 'lose-companion'; companionId: string }
  | { kind: 'record'; title: string; text: string }
  | { kind: 'stat'; stat: 'speed' | 'carry' }
  | { kind: 'familiar-end' }
  | { kind: 'guild-level'; direction: 'down' | 'up' }
  | { kind: 'reputation'; amount: 5 | -5 }
  | { kind: 'remove-settlement'; locationId: string }
  | { kind: 'close-path'; from: string; to: string }
  | { kind: 'add-path'; from: string; to: string }
  | { kind: 'change-region'; locationId: string; region: string }
  | { kind: 'location-ban'; locationId: string };

export interface TangibleLocationOption {
  id: string;
  name: string;
  kind?: string;
  region?: string;
  neighbors: readonly string[];
}

type CellId =
  | 'you-retire' | 'you-lose' | 'you-tool' | 'you-stat'
  | 'familiar-end' | 'familiar-skip' | 'familiar-improve' | 'familiar-learn'
  | 'guild-revert' | 'guild-minus' | 'guild-plus' | 'guild-up'
  | 'map-remove-settlement' | 'map-remove-path' | 'map-add-path' | 'map-region'
  | 'beasts-service-ban' | 'beasts-location-ban' | 'beasts-discount' | 'beasts-clinic';

/** `press` says what pressing does; an effect the app cannot carry out is written down instead. */
interface Cell { id: CellId; label: string; detail: string; press: string }

const TABLE: Array<{ subject: string; cells: Cell[] }> = [
  { subject: '나', cells: [
    { id: 'you-retire', label: '은퇴해요', detail: '이 약제사의 여행은 여기서 끝나요', press: '은퇴하기' },
    { id: 'you-lose', label: '무언가를 잃어요', detail: '곤충 길동무 하나나 장신구 몇 개를 잃어요', press: '잃기' },
    { id: 'you-tool', label: '무언가를 얻어요', detail: '도구 하나나 개조 하나를 얻어요. 얻은 것은 휴식기의 도구와 마차에서 짐에 더해 주세요', press: '일지에 적기' },
    { id: 'you-stat', label: '더 튼튼해져요', detail: '속도나 짐이 앞으로 계속 1 늘어요', press: '늘리기' }
  ] },
  { subject: '길동무', cells: [
    { id: 'familiar-end', label: '헤어져요', detail: '이제 함께하지 않고, 길동무의 도움도 사라져요', press: '헤어지기' },
    { id: 'familiar-skip', label: '다음 여정은 쉬어요', detail: '다음 여정에는 함께하지 않아요. 그동안 길동무의 도움을 쓰지 말아 주세요', press: '일지에 적기' },
    { id: 'familiar-improve', label: '도움이 좋아져요', detail: '지금 주는 도움이 더 좋아져요. 어떻게 좋아졌는지 적어 주세요', press: '일지에 적기' },
    { id: 'familiar-learn', label: '새로 배워요', detail: '도움 하나를 더 배워요. 무엇을 배웠는지 적어 주세요', press: '일지에 적기' }
  ] },
  { subject: '길드', cells: [
    { id: 'guild-revert', label: '한 단계 내려가요', detail: '길드 명성이 이전 단계가 시작되는 값으로 돌아가요', press: '내리기' },
    { id: 'guild-minus', label: '평판이 나빠져요', detail: '길드 명성이 5 내려가요', press: '내리기' },
    { id: 'guild-plus', label: '평판이 좋아져요', detail: '길드 명성이 5 올라요', press: '올리기' },
    { id: 'guild-up', label: '한 단계 올라가요', detail: '길드 명성이 다음 단계가 시작되는 값으로 올라요', press: '올리기' }
  ] },
  { subject: '지도', cells: [
    { id: 'map-remove-settlement', label: '정착지가 사라져요', detail: '정착지 하나가 야생으로 돌아가요', press: '지도에서 지우기' },
    { id: 'map-remove-path', label: '길이 끊겨요', detail: '두 곳 사이의 길을 더는 지날 수 없어요', press: '길 끊기' },
    { id: 'map-add-path', label: '길이 생겨요', detail: '두 곳 사이에 새 길이 나요', press: '길 내기' },
    { id: 'map-region', label: '땅이 바뀌어요', detail: '정착지 하나의 지역 유형이 바뀌어요', press: '바꾸기' }
  ] },
  { subject: '숲의 동물들', cells: [
    { id: 'beasts-service-ban', label: '서비스가 막혀요', detail: '길드가 어떤 서비스를 더는 쓸 수 없어요. 무엇인지 적고 앞으로 고르지 말아 주세요', press: '일지에 적기' },
    { id: 'beasts-location-ban', label: '한 곳이 문을 닫아요', detail: '나는 그 도시나 정착지에 들어가거나 지나갈 수 없어요', press: '막기' },
    { id: 'beasts-discount', label: '싸게 바꿔 줘요', detail: '어느 정착지에서 물물교환할 때 값을 깎아 줘요. 어디서 얼마나 깎아 주는지 적어 주세요', press: '일지에 적기' },
    { id: 'beasts-clinic', label: '진료소를 열어요', detail: '알맞은 곳에 진료소를 열거나 길드가 막은 일을 풀어요. 진료소는 휴식기에 열 수 있어요', press: '일지에 적기' }
  ] }
];
const OTHER = '그 밖의 일';

const REGIONS = [
  { value: 'Forest', label: '숲' }, { value: 'Meadow', label: '초원' }, { value: 'Loch', label: '호수' }, { value: 'Bog', label: '늪지' }, { value: 'Mountain', label: '산맥' }
];

const isPlaceholderName = (name: string) => /위치\s*\d+$|추가 표시\s*\d+$|^loc_\d+$/i.test(name);

/** p.39: who or what a Journey changed for good, how, and only then what that needs. */
export default function TangibleEffectsPanel({ reputation, trinketCount, familiarLabel, companions, locations, told, onUndo, retireBlocked, onApply, onRetire }: {
  reputation: number;
  trinketCount: number;
  familiarLabel: string | null;
  companions: Array<{ id: string; label: string }>;
  locations: TangibleLocationOption[];
  /** The last change made here. */
  told: string[];
  onUndo?: () => void;
  /** Why this character cannot retire under the rules in play. */
  retireBlocked?: string;
  onApply: (effect: TangibleEffect) => void;
  onRetire: () => void;
}) {
  const [subject, setSubject] = useState('');
  const [selected, setSelected] = useState<CellId | ''>('');
  const [locationId, setLocationId] = useState('');
  const [otherId, setOtherId] = useState('');
  const [region, setRegion] = useState('');
  const [amount, setAmount] = useState(1);
  const [loseMode, setLoseMode] = useState('');
  const [companionId, setCompanionId] = useState('');
  const [stat, setStat] = useState('');
  const [note, setNote] = useState('');

  const sorted = useMemo(() => [...locations].sort((a, b) =>
    Number(isPlaceholderName(a.name)) - Number(isPlaceholderName(b.name)) || a.name.localeCompare(b.name, 'ko')), [locations]);
  const settlements = sorted.filter(row => row.kind === 'settlement' || row.kind === 'city');
  const byId = useMemo(() => new Map(locations.map(row => [row.id, row])), [locations]);
  const neighbors = (byId.get(locationId)?.neighbors || []).flatMap(id => byId.get(id) || []);
  const cells = TABLE.find(row => row.subject === subject)?.cells || [];
  const cell = cells.find(row => row.id === selected);

  const choose = (id: string) => {
    setSelected(id as CellId | '');
    [setLocationId, setOtherId, setRegion, setLoseMode, setCompanionId, setStat, setNote].forEach(clear => clear(''));
    setAmount(1);
  };
  const pick = (question: string, value: string, onChange: (value: string) => void, options: Array<{ value: string; label: string; disabled?: boolean; disabledReason?: string }>) => <div className="lasting-effects__need">
    <h5>{question}</h5><ChoiceList label={question} value={value} options={options} onChange={onChange} />
  </div>;
  const place = (question: string, value: string, onChange: (id: string) => void, rows: TangibleLocationOption[]) =>
    pick(question, value, onChange, rows.map(row => ({ value: row.id, label: row.name })));
  const words = (question: string) => <label className="encounter-scene__memory"><span>{question}</span>
    <textarea rows={2} value={note} onChange={event => setNote(event.target.value)} />
  </label>;

  const need = (): { body: ReactNode; effect: TangibleEffect | null } => {
    if (subject === OTHER) return { body: words('무엇이 영영 바뀌었나요?'), effect: note.trim() ? { kind: 'record', title: '직접 정한 결과', text: note.trim() } : null };
    switch (cell?.id) {
      case undefined: return { body: null, effect: null };
      case 'you-retire': return { body: <p>은퇴하면 되돌릴 수 없어요. 진료소와 처방은 다음 약제사가 물려받아요.</p>, effect: { kind: 'retire' } };
      case 'you-lose': return {
        body: <>
          {pick('무엇을 잃었나요?', loseMode, setLoseMode, [
            { value: 'trinkets', label: `장신구 · 지금 ${trinketCount}개`, disabled: trinketCount === 0, disabledReason: trinketCount === 0 ? '가진 장신구가 없어요.' : undefined },
            { value: 'companion', label: '곤충 길동무', disabled: companions.length === 0, disabledReason: companions.length === 0 ? '함께 다니는 곤충 길동무가 없어요.' : undefined }
          ])}
          {loseMode === 'trinkets' && <label className="clinic__field">몇 개를 잃었나요? <input type="number" min={1} max={trinketCount} value={amount} onChange={event => setAmount(Math.max(1, Number(event.target.value) || 1))} /></label>}
          {loseMode === 'companion' && pick('누가 떠났나요?', companionId, setCompanionId, companions.map(row => ({ value: row.id, label: row.label })))}
        </>,
        effect: loseMode === 'trinkets' && trinketCount > 0 ? { kind: 'lose-trinkets', amount: Math.min(amount, trinketCount) }
          : loseMode === 'companion' && companionId ? { kind: 'lose-companion', companionId } : null
      };
      case 'you-stat': return {
        body: pick('무엇이 늘었나요?', stat, setStat, [{ value: 'speed', label: '속도 1' }, { value: 'carry', label: '짐 1' }]),
        effect: stat ? { kind: 'stat', stat: stat as 'speed' | 'carry' } : null
      };
      case 'familiar-end': return {
        body: <p>{familiarLabel ? `${familiarLabel}의 도움이 사라져요.` : '지금은 길동무의 도움을 받고 있지 않아요.'}</p>, effect: familiarLabel ? { kind: 'familiar-end' } : null
      };
      case 'guild-revert':
      case 'guild-up': return { body: <p>지금 길드 명성은 {reputation}이에요.</p>, effect: { kind: 'guild-level', direction: cell!.id === 'guild-up' ? 'up' : 'down' } };
      case 'guild-minus': return { body: null, effect: { kind: 'reputation', amount: -5 } };
      case 'guild-plus': return { body: null, effect: { kind: 'reputation', amount: 5 } };
      case 'map-remove-settlement': return { body: place('어느 정착지가 사라졌나요?', locationId, setLocationId, settlements), effect: locationId ? { kind: 'remove-settlement', locationId } : null };
      case 'map-remove-path': return {
        body: <>
          {place('어디에서 이어지던 길인가요?', locationId, id => { setLocationId(id); setOtherId(''); }, sorted)}
          {locationId && place('어디까지 이어졌나요?', otherId, setOtherId, neighbors)}
        </>,
        effect: locationId && otherId ? { kind: 'close-path', from: locationId, to: otherId } : null
      };
      case 'map-add-path': return {
        body: <>
          {place('어디에서 시작하는 길인가요?', locationId, setLocationId, sorted)}
          {locationId && place('어디까지 가나요?', otherId, setOtherId, sorted.filter(row => row.id !== locationId))}
        </>,
        effect: locationId && otherId && locationId !== otherId ? { kind: 'add-path', from: locationId, to: otherId } : null
      };
      case 'map-region': return {
        body: <>
          {place('어느 정착지인가요?', locationId, setLocationId, settlements)}
          {locationId && pick('어떤 땅이 되었나요?', region, setRegion, REGIONS)}
        </>,
        effect: locationId && region ? { kind: 'change-region', locationId, region } : null
      };
      case 'beasts-location-ban': return { body: place('어디에 못 들어가나요?', locationId, setLocationId, settlements), effect: locationId ? { kind: 'location-ban', locationId } : null };
      default: return { body: words('무슨 일이 있었나요?'), effect: note.trim() ? { kind: 'record', title: cell!.label, text: `${cell!.detail}.\n${note.trim()}` } : null };
    }
  };
  const { body, effect } = need();
  const blocked = cell?.id === 'you-retire' ? retireBlocked : undefined;

  return <section className="journey-step lasting-effects" aria-label="오래 남을 변화">
    <h3>오래 남을 변화가 있었나요?</h3>
    <p>여정의 결말이 앞으로의 놀이를 바꿀 수 있어요. 없었다면 그냥 지나가도 돼요.</p>
    {told.length > 0 && <div className="lasting-effects__told" role="status">
      <ul className="encounter-scene__story">{told.map(line => <li key={line}>{line}</li>)}</ul>
      {onUndo && <button type="button" className="clinic__quiet" onClick={onUndo}>되돌리기</button>}
    </div>}
    <ChoiceList decides label="누구에게 남은 변화인가요?" value={subject} options={[...TABLE.map(row => row.subject), OTHER].map(value => ({ value, label: value }))} onChange={value => { setSubject(value === subject ? '' : value); choose(''); }} />
    {cells.length > 0 && <ChoiceList decides label={`${subject}에게 생긴 변화`} value={selected} options={cells.map(row => ({
      value: row.id, label: `${row.label} · ${row.detail}`,
      ...(row.id === 'you-retire' && retireBlocked ? { disabled: true, disabledReason: retireBlocked } : {})
    }))} onChange={choose} />}
    {(cell || subject === OTHER) && !blocked && <>
      {body}
      <div className="road__acts">
        <button type="button" className="btn-cozy-secondary" disabled={!effect} onClick={() => {
          if (!effect) return;
          if (effect.kind === 'retire') onRetire(); else onApply(effect);
          setSubject(''); choose('');
        }}>{cell ? cell.press : '일지에 적기'}</button>
      </div>
    </>}
  </section>;
}
