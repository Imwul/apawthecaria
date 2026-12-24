import {
  localizeCanonicalToolName,
  localizePreparationMethod,
  localizeRegionLabel,
  localizeSeasonLabel,
  localizeSeverityLabel
} from '../localization/gameplayKo';
import type { RulebookReferenceDetail, RulebookReferenceEntry, RulebookReferenceKind } from '../rulebook/types';

export const RULEBOOK_KIND_LABELS: Record<RulebookReferenceKind, string> = {
  rule: '규칙',
  procedure: '규칙',
  guidance: '규칙',
  downtime: '규칙',
  table: '규칙',
  example: '규칙',
  encounter: '조우',
  'printed-effect': '조우',
  ailment: '질환',
  ingredient: '영약재',
  remedy: '영약재 부위',
  tag: '약효',
  tool: '도구',
  service: '길드 서비스',
  clinic: '약제소 설비',
  wagon: '마차',
  companion: '동행',
  barrow: '고분',
  region: '지역',
  season: '계절',
  source: '룰북 원문'
};

/** What is worth reading about each kind of entry, and the word for it. Everything else in the catalogue is there for the app. */
const FACT_LABELS: Partial<Record<RulebookReferenceKind, Record<string, string>>> = {
  ailment: { Severity: '중증도', Timer: '치료할 시간', Requirement: '필요 약효', '특수 규칙': '특별한 조건', 성공: '치료하면', 실패: '치료하지 못하면' },
  ingredient: { Type: '분류', 'Base Rarity': '기본 희귀도', Region: '나는 지역', Season: '나는 계절' },
  remedy: { Potency: '약효', 'Required Tool': '필요한 도구', Weight: '무게', Uses: '쓸 수 있는 횟수', Restrictions: '특별한 조건' },
  tool: { Cost: '가격', Location: '파는 곳', Weight: '무게', 'Base Tool': '개조하는 도구', Replacement: '대신하는 도구' },
  service: { Provider: '제공하는 곳', Cost: '가격', 'Unlock / Location': '이용 장소', Duration: '이어지는 동안' },
  clinic: { Unlock: '갖추려면' },
  wagon: { Cost: '가격', Location: '파는 곳' },
  companion: { Cost: '가격', Regions: '만나는 지역' },
  barrow: { Class: '큰짐승', Suits: '문양', Timer: '타이머', Requirement: '필요 약효' },
  season: { 'Next Season': '다음 계절' },
  guidance: { '서술과 규칙': '함께 알아 둘 것' }
};
const SAYS_NOTHING = new Set(['', '없음', 'none', '아님', '원문 선택', '원문 특수', '해당 없음']);
const COUNTED: Record<string, (value: string) => string> = {
  Cost: value => value.split(' / ').map(amount => /^\d+$/.test(amount) ? `장신구 ${amount}개` : amount).join(' 또는 '),
  Uses: value => `${value}번`
};

/** The facts of one entry in reading order, without rows that say nothing or repeat the line above them. */
export const rulebookFacts = (entry: RulebookReferenceEntry): RulebookReferenceDetail[] => {
  if (entry.kind === 'encounter') {
    const said = (key: string) => formatRulebookDetailValue(key === '지역' ? 'Region' : key === '계절' ? 'Season' : key, entry.details.find(row => row.label === key)?.value || '');
    return [{ label: '만나는 곳', value: [`${said('분류')} 조우`, said('지역'), said('장소'), said('계절'), `카드 ${said('카드')}`].join(' · ') }];
  }
  return Object.entries(FACT_LABELS[entry.kind] || {}).flatMap(([key, label]) => {
    const row = entry.details.find(detail => detail.label === key);
    if (!row || SAYS_NOTHING.has(row.value.trim()) || (key === 'Timer' && row.value === '0')) return [];
    const shown = key === 'Timer' && entry.kind === 'ailment' ? `${row.value}시간`
      : entry.kind === 'ingredient' && (key === 'Region' || key === 'Season') ? whereItGrows(key, row.value)
        : formatRulebookDetailValue(key, row.value);
    const value = COUNTED[key]?.(shown) || shown;
    return SAYS_NOTHING.has(value) || value === entry.summary ? [] : [{ label, value }];
  });
};

/** “늪지, 숲 · 드물게 산맥”: places where a Reagent cannot be found are left out. */
const whereItGrows = (label: 'Region' | 'Season', value: string): string => {
  const rows = value.split(' / ').map(pair => pair.split(':').map(part => part.trim()));
  const named = (availability: string) => rows.filter(row => row[1] === availability)
    .map(([id]) => label === 'Region' ? localizeRegionLabel(id) : localizeSeasonLabel(id)).join(', ');
  const common = named('Common'), rare = named('Rare');
  return [common, rare && `드물게 ${rare}`].filter(Boolean).join(' · ');
};

const directDetailValueLabels: Record<string, string> = {
  ANIMAL: '동물',
  PLANT: '식물',
  INSECT: '곤충',
  EARTH: '광물',
  TITAN: '티탄',
  remedy: '처방',
  trade: '거래품',
  lesser: localizeSeverityLabel('lesser'),
  intermediate: localizeSeverityLabel('intermediate'),
  severe: localizeSeverityLabel('severe'),
  dire: localizeSeverityLabel('dire'),
  Yes: '예',
  No: '아니요',
  none: '없음',
  true: '해당',
  false: '해당 없음',
  travel: '이동',
  foraging: '채집',
  social: '사교',
  narrative: '서사 선택',
  'structured-choice': '구조화된 선택',
  deterministic: '자동 판정',
  'external-player': '플레이어가 직접 처리',
  reagent: '영약재',
  journey: '여정',
  upgrade: '개조',
  move: '이동',
  'map-edge': '지도 연결',
  'map-node': '지도 위치',
  settlement: '정착지',
  'pending-delivery': '전달할 때까지',
  'once-per-journey': '여정마다 한 번',
  'until-destination': '목적지까지',
  instant: '즉시',
  'three-moves': '이동 3회',
  'until-next-spring': '다음 봄까지',
  'add-path': '경로 추가',
  'convert-waterways': '수로 변경',
  'temporary-region': '지역 일시 변경',
  'remove-threat': '위협 제거',
  Towering: '거대한 큰짐승',
  Many: '무리 지은 큰짐승',
  Violent: '난폭한 큰짐승',
  Demanding: '까다로운 큰짐승'
};

const availabilityLabels: Record<string, string> = {
  Common: '흔함',
  Rare: '드묾',
  Unavailable: '없음'
};

const locationLabels: Record<string, string> = {
  'Starting / special': '시작 장비 또는 특수 획득',
  Any: '모든 장소',
  'Any City': '모든 도시',
  'Any Settlement or City': '모든 정착지와 도시',
  'Bog Settlement': '늪지 정착지',
  'Forest Settlement': '숲 정착지',
  'Loch Settlement': '호수 정착지',
  'Meadow Settlement': '초원 정착지',
  'Mountain Settlement': '산맥 정착지'
};

const localizeToolList = (value: string): string => value
  .split(',')
  .map(item => localizeCanonicalToolName(item.trim()))
  .join(' · ');

export const formatRulebookDetailValue = (label: string, value: string): string => {
  if (label === 'Cost' && value === 'Not sold') return '판매하지 않음';
  if (label === 'Location') return value.split(',').map(item => locationLabels[item.trim()] || item.trim()).join(' · ');
  if (label === 'Region' || label === 'Season') {
    if (!value.includes(':')) {
      if (label === 'Season' && value === 'Any Season') return '모든 계절';
      return label === 'Region' ? localizeRegionLabel(value) : localizeSeasonLabel(value);
    }
    return value.split(' / ').map(pair => {
      const [id, availability] = pair.split(':').map(part => part.trim());
      const localizedId = label === 'Region' ? localizeRegionLabel(id) : localizeSeasonLabel(id);
      return `${localizedId}: ${availabilityLabels[availability] || availability}`;
    }).join(' · ');
  }
  if (label === 'Preparation') return value.split(',').map(item => localizePreparationMethod(item.trim())).join(' · ');
  if (label === 'Required Tool' || label === 'Base Tool' || label === 'Replacement') {
    return value === 'none' || value === '아님' ? '없음' : localizeToolList(value);
  }
  if (label === 'Weight') {
    const weight = Number(value);
    if (!Number.isFinite(weight)) return value;
    if (Math.abs(weight - 1 / 3) < 0.001) return '1/3';
    if (Math.abs(weight - 2 / 3) < 0.001) return '2/3';
    return Number.isInteger(weight) ? String(weight) : weight.toFixed(1);
  }
  if (label === 'Next Season') return localizeSeasonLabel(value);
  return directDetailValueLabels[value] || value;
};
