/**
 * What each printed Encounter branch actually does once its cards are drawn.
 *
 * The generic follow-up sheet reads effects out of prose, so it used to offer
 * every sentence of a branch at once and let the player pick any result no
 * matter which card came up. Rows here state the results one by one: the drawn
 * cards choose the row, and only that row's changes are offered.
 */
import { REAGENTS } from './rules/data/reagents';
import { COMPANIONS } from './rules/data/mobility';
import { TOOLS } from './rules/data/tools';
import { ENCOUNTER_CONDITION_CODES as CODES } from './rules/encounterConditionRuntime';
import type { EncounterOutcomeCard, EncounterOutcomeFacts, ManualEffectDraft } from './rules';
import type { EngineInventoryItem } from './rules/gameplay';
import type {
  PrintedCanonicalActionTemplate,
  PrintedItemFilter,
  PrintedMovementRule,
  PrintedResolutionInput
} from './rules/printedEffects';
import { RULE_TAGS } from './rules/tags';
import { currentTermsKo } from './localization/currentTermsKo';
import type { ReagentDefinition, ReagentPreparation, Region, RuleTag, Season } from './rules/types';
import { reagentPartOptionLabel } from './rules/reagentItemName';

type SpecAction = Omit<PrintedCanonicalActionTemplate, 'id' | 'sourceText'> & { key: string; sourceText?: string };

interface OutcomeBranch {
  fields?: PrintedResolutionInput[];
  actions?: SpecAction[];
  followUps?: string[];
}

interface OutcomeRow extends OutcomeBranch {
  value: string;
  /** Omitted when the player decides; otherwise the drawn cards or the Bags do. */
  when?: boolean;
}

interface OutcomeSpec extends OutcomeBranch {
  label?: string;
  outcomes?: OutcomeRow[];
}

interface SpecContext {
  cards: readonly EncounterOutcomeCard[];
  facts: EncounterOutcomeFacts;
  season: Season | undefined;
  locationId: string;
  patientId: string;
  value: (id: string) => string;
  count: (id: string) => number;
}

export const ENCOUNTER_OUTCOME_INPUT_ID = 'encounter-outcome';

const EMPTY_FACTS: EncounterOutcomeFacts = {
  trinkets: 99, reputation: 0, carry: 0, bagWeight: 0, toolIds: [], hasPatient: true
};

// ---------------------------------------------------------------- inputs

const partOption = (reagent: ReagentDefinition, part: ReagentPreparation): string => (
  reagentPartOptionLabel(reagent, part)
);

const partOptions = (accept: (reagent: ReagentDefinition, part: ReagentPreparation) => boolean): string[] => (
  REAGENTS.flatMap(reagent => reagent.preparations
    .filter(part => accept(reagent, part))
    .map(part => partOption(reagent, part)))
);

const growsIn = (reagent: ReagentDefinition, region: Region): boolean => (
  reagent.regionAvailability[region] !== 'Unavailable'
);

const pick = (id: string, label: string, options: string[], helpText?: string): PrintedResolutionInput => ({
  id, type: 'choice', label, required: true, options, ...(helpText ? { helpText } : {})
});

const amounts = (from: number, to: number): string[] => (
  Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => String(from + index))
);

const ENCOUNTER_TOOL_OPTIONS = TOOLS
  .filter(tool => tool.category !== 'basic' || tool.cost !== null)
  .map(tool => tool.canonicalName);

const COMPANION_OPTIONS = COMPANIONS
  .filter(companion => companion.id !== 'cranky-contraption')
  .map(companion => companion.canonicalName);

// --------------------------------------------------------------- changes

const signed = (value: number): string => `${value > 0 ? '+' : ''}${value}`;

const reputation = (amount: number): SpecAction => ({
  key: 'reputation', kind: 'modify-reputation', label: `길드 명성 ${signed(amount)}`, amount
});
const trinkets = (amount: number): SpecAction => ({
  key: 'trinkets', kind: 'modify-trinkets', label: `장신구 ${signed(amount)}`, amount
});
const pay = (amount: number): SpecAction => ({
  key: 'payment', kind: 'modify-trinkets', label: `장신구 ${amount}개 내기`, amount: -amount, cost: true
});
const markDays = (amount: number): SpecAction => ({
  key: 'days', kind: 'modify-days', label: `달력에 ${amount}일 표시`, amount
});
const addDay: SpecAction = {
  key: 'extra-day', kind: 'extend-calendar', label: '달력에 쓸 수 있는 날 +1', amount: 1
};
const points = (amount: number): SpecAction => ({
  key: 'points', kind: 'modify-foraging-points', label: `채집 포인트 ${signed(amount)}`, amount
});
const timers = (amount: number): SpecAction => ({
  key: 'timers', kind: 'modify-timer', label: `모든 타이머 ${signed(amount)}`, amount
});
const gainPart = (inputId: string, label = '고른 영약재 부위 얻기'): SpecAction => ({
  key: `gain:${inputId}`, kind: 'gain-inventory', label, targetInputId: inputId
});
const gainTool = (inputId: string): SpecAction => ({
  key: `gain:${inputId}`, kind: 'gain-inventory', label: '고른 도구 얻기', targetInputId: inputId
});
const gainNamed = (key: string, name: string, label: string): SpecAction => ({
  key: `gain:${key}`, kind: 'gain-inventory', label, fixedTarget: name
});
const gainItem = (
  key: string,
  label: string,
  item: Partial<Omit<EngineInventoryItem, 'id'>> & { name: string }
): SpecAction => ({ key: `gain:${key}`, kind: 'gain-inventory', label, item });
const give = (key: string, label: string, itemFilter: PrintedItemFilter): SpecAction => ({
  key: `give:${key}`, kind: 'remove-inventory', label, targetType: 'inventory-item', itemFilter, cost: true
});
const lose = (key: string, label: string, itemFilter?: PrintedItemFilter): SpecAction => ({
  key: `lose:${key}`, kind: 'remove-inventory', label, targetType: 'inventory-item', itemFilter: itemFilter || 'leave-behind'
});
const loseMany = (count: number, label: string): SpecAction[] => (
  Array.from({ length: count }, (_, index) => lose(`${index + 1}`, `${label} ${index + 1}`))
);
const condition = (key: string, label: string, code: string): SpecAction => ({
  key: `condition:${key}`, kind: 'record-condition', label, fixedTarget: code
});
const move = (label: string, movement: PrintedMovementRule): SpecAction => ({
  key: 'move', kind: 'record-movement', label, targetType: 'location', movement
});
const joinedBy = (companionId: string, label: string): SpecAction => ({
  key: `companion:${companionId}`, kind: 'gain-companion', label, companionId
});

const meal = (name: string, potency: number, weight: number, quantity = 1) => ({
  name,
  type: 'reagent' as const,
  weight,
  quantity,
  usesRemaining: 1,
  customReagent: {
    baseRarity: 1, targetTag: 'FAIR' as RuleTag, preparation: 'Used', potency, uses: 1, reagentType: 'PLANT' as const
  },
  encounterMetadata: { kind: 'prepared-supply' }
});

/** p.195: the buyer decides what the foreign cutting is and does. */
const foreignReagent = (name: string, reagentType: ReagentDefinition['type'], tag: RuleTag, method: string) => ({
  name: `외지 영약재: ${name}`,
  type: 'reagent' as const,
  weight: 2 / 3,
  usesRemaining: 1,
  customReagent: { baseRarity: 0, targetTag: tag, preparation: method, potency: 2, uses: 1, reagentType },
  encounterMetadata: { kind: 'foreign-reagent', reagentType, tagPotency: 2, preparationMethods: [method] }
});

// ----------------------------------------------------------------- cards

const suitIs = (x: SpecContext, ...suits: string[]): boolean | undefined => (
  x.cards.length === 0 ? undefined : suits.includes(x.cards[0].suit)
);
const sum = (cards: readonly EncounterOutcomeCard[]): number => cards.reduce((total, card) => total + card.value, 0);
const best = (cards: readonly EncounterOutcomeCard[]): number => Math.max(0, ...cards.map(card => card.value));

/** The card plan re-draws level contests, so a tie only reaches this point in older saves. */
const duel = (
  x: SpecContext,
  score: (cards: readonly EncounterOutcomeCard[]) => number = best
): { win: boolean | undefined; lose: boolean | undefined } => {
  if (x.cards.length < 2) return { win: undefined, lose: undefined };
  const gap = score(x.cards.filter(card => card.mine)) - score(x.cards.filter(card => !card.mine));
  return { win: gap >= 0, lose: gap <= 0 };
};

/** Unknown facts leave the row to the player. */
const is = <T,>(value: T | undefined, expected: T): boolean | undefined => (value === undefined ? undefined : value === expected);

const here = (x: SpecContext, code: string): string => `${code}:${x.locationId}`;

// ------------------------------------------------------------- the table

const talons = (x: SpecContext): OutcomeSpec => ({
  label: '바다수리에게서 벗어난 결과',
  outcomes: [
    { value: '♥ · 상승 기류를 타고 목적지에 안전하게 도착', when: suitIs(x, '♥') },
    {
      value: '♦ · 도착했지만 가방 하나가 없어짐',
      when: suitIs(x, '♦'),
      fields: [pick('lost-count', '잃어버린 물품 수', amounts(0, 50), '합쳐서 무게 1 이상이 되어야 합니다. 가방이 그보다 가벼우면 든 것이 모두 없어집니다.')],
      actions: loseMany(x.count('lost-count'), '잃어버린 물품')
    },
    {
      value: '♣ / ♠ · 비행 경로 중간에 추락',
      when: suitIs(x, '♣', '♠'),
      actions: [move('비행 경로 중간 지점에 떨어지기', { mode: 'flight', part: 'halfway' })]
    }
  ]
});

const highAbove: Record<string, (x: SpecContext) => OutcomeSpec> = {
  'spiral-intervene': () => ({
    actions: [move('비행 경로 가까이에 내려앉기', { mode: 'flight', part: 'near' })],
    followUps: ['내려앉은 곳의 여정 조우를 하나 뽑아, 낯선 여행자에게 일어난 일로 읽고 평소처럼 판정하세요.']
  }),
  'spiral-mind-business': () => ({
    actions: [move('비행 경로 가까이에 안전하게 내려앉기', { mode: 'flight', part: 'near' })]
  }),
  'ignore-distraction': () => ({})
};

const bakarVisit = (x: SpecContext): OutcomeSpec => ({
  label: '바카르와의 만남',
  outcomes: [
    { value: '첫 만남 · 바카르가 티탄과 그들의 글자에 관해 아는 것을 들려줍니다', when: is(x.facts.bakarStage, 'chat') },
    { value: '재회 · 그사이 바카르가 맞춰 낸 수수께끼의 새 조각을 나눕니다', when: is(x.facts.bakarStage, 'reunion') },
    { value: '발견 · 모든 유적을 함께 본 뒤, 바카르가 먼 길을 떠난다고 알립니다', when: is(x.facts.bakarStage, 'discovery') }
  ]
});

/** The card that names the loss also counts down the Bag list, so the sheet finds the Item itself. */
const lostItemByCount = (x: SpecContext): SpecAction => ({
  ...lose(
    'counted',
    x.cards.length > 0 ? `가방 목록을 위에서부터 ${x.cards[0].value}번 세어 닿은 물품 잃기` : '카드 값만큼 세어 닿은 물품 잃기'
  ),
  ...(x.cards.length > 0 ? { countTo: x.cards[0].value } : {})
});

const SPECS: Record<string, Record<string, (x: SpecContext) => OutcomeSpec>> = {
  // ------------------------------------------------------------- Travel
  'travel-bog-a-2': {
    'follow-the-trail': x => ({
      label: '도깨비불이 데려간 곳',
      outcomes: [
        { value: '♥ · 숨은 지름길', when: suitIs(x, '♥'), actions: [addDay] },
        {
          value: '♦ · 쓰러진 동물이 쥐고 있던 도구',
          when: suitIs(x, '♦'),
          fields: [pick('wisp-tool', '가져갈 도구', ENCOUNTER_TOOL_OPTIONS)],
          actions: [gainTool('wisp-tool')]
        },
        { value: '♣ / ♠ · 썩은 달걀 냄새가 나는 빈 웅덩이', when: suitIs(x, '♣', '♠'), actions: [markDays(1)] }
      ]
    })
  },
  'travel-bog-3-4': {
    'trade-spare-material': () => ({
      fields: [pick('bog-part', '장신구와 바꿀 늪지 영약재', partOptions(reagent => growsIn(reagent, 'Bog')))],
      actions: [gainPart('bog-part')]
    })
  },
  'travel-bog-9-10-spring': {
    'helping-paw': () => ({
      actions: [condition('helping-paw', '다음 이동 전까지 채집 포인트를 두 배로 얻기', CODES.doubledForaging)]
    })
  },
  'travel-bog-9-10-autumn': {
    'buy-boxes-of-treats': x => {
      const count = x.count('treat-boxes');
      return {
        fields: [pick('treat-boxes', '바꿀 간식 상자 수', amounts(1, Math.min(12, Math.max(1, x.facts.trinkets))), '한 상자에 장신구 1개. 무게 2/3, FAIR 4입니다.')],
        actions: count > 0 ? [pay(count), gainItem('treats', `간식 상자 ${count}개 얻기`, meal('Box of Treats', 4, 2 / 3, count))] : []
      };
    }
  },
  'travel-bog-9-10-winter': {
    'abandon-your-things': x => ({
      fields: [pick('left-count', '두고 갈 물품 수', amounts(1, 12), '이 장소로 다시 오면 그대로 되찾습니다.')],
      actions: loseMany(x.count('left-count'), '두고 갈 물품')
    })
  },
  'travel-bog-j-autumn': {
    testing: x => ({
      label: '새 버섯을 먹어 본 결과',
      outcomes: [
        {
          value: '♥ · 약효가 있다! 영약재 목록에 올리기',
          when: suitIs(x, '♥'),
          fields: [
            { id: 'mushroom-name', type: 'free-text', label: '내가 붙인 버섯 이름', required: false },
            pick('mushroom-tag', '이 버섯의 약효', [...RULE_TAGS])
          ],
          actions: x.value('mushroom-tag') ? [gainItem('mushroom', `새 버섯 · ${x.value('mushroom-tag')} 2 얻기`, {
            name: x.value('mushroom-name').trim() || '내가 찾은 새 버섯',
            type: 'reagent',
            weight: 1 / 3,
            usesRemaining: 1,
            customReagent: {
              baseRarity: 10, targetTag: x.value('mushroom-tag') as RuleTag, preparation: 'Used', potency: 2, uses: 1, reagentType: 'PLANT'
            }
          })] : []
        },
        {
          value: '♦ · 맛있다! 정착지에서 장신구 1개와 바꾸기',
          when: suitIs(x, '♦'),
          actions: [gainItem('tasty', '맛있는 버섯 챙기기', { name: 'Delicious Mushroom', weight: 0, barterValue: 1 })]
        },
        { value: '♣ / ♠ · 독이 있다! 3일을 표시할 때까지 속도 절반', when: suitIs(x, '♣', '♠') }
      ]
    })
  },
  'travel-bog-j-winter': {
    'stop-and-help': () => ({ actions: [move('가장 가까운 정착지로 바래다주기', { mode: 'nearest', place: 'settlement' })] })
  },
  'travel-bog-m-spring': {
    'lucky-break': () => ({
      label: '단단한 길을 더 걸을까요?',
      outcomes: [
        { value: '더 나아가기 · 최대 2경로', actions: [move('더 걸어간 곳', { mode: 'paths', min: 1, max: 2 })] },
        { value: '여기서 멈추기' }
      ]
    })
  },
  'travel-forest-9-10-summer': {
    'seek-shelter': x => ({
      label: '하룻밤 피한 곳',
      outcomes: [
        { value: '♥ / ♦ · 안전하고 포근한 곳', when: suitIs(x, '♥', '♦') },
        { value: '♣ / ♠ · 춥고 축축하고 무서운 곳 · 다음 이동 속도 절반', when: suitIs(x, '♣', '♠') }
      ]
    })
  },
  'travel-forest-j-spring': {
    'find-another-route': () => ({ actions: [move('마지막 두 경로를 피해 다시 정한 목적지', { mode: 'replan', avoidLast: 2 })] }),
    'brave-the-monsters': () => ({ actions: [lose('dropped', '달아나며 떨어뜨린 영약재나 도구', 'reagent-or-tool')] })
  },
  'travel-forest-j-autumn': {
    'lose-bag-item': () => ({
      actions: [
        lose('slipped', '미끄러지며 잃은 영약재나 도구', 'reagent-or-tool'),
        { key: 'new-path', kind: 'record-map-change', label: '이곳과 이을 가까운 장소', targetType: 'location', sourceText: 'Connect this Location to another unconnected nearby Location with a new Path.' }
      ]
    }),
    'mark-a-day': () => ({
      actions: [{ key: 'new-path', kind: 'record-map-change', label: '이곳과 이을 가까운 장소', targetType: 'location', sourceText: 'Connect this Location to another unconnected nearby Location with a new Path.' }]
    })
  },
  'travel-forest-m-winter': {
    'roadside-tea': () => ({
      actions: [give('tea', '차로 끓일 FAIR / STOMACH 영약재', { tags: ['FAIR', 'STOMACH'] }), markDays(1), reputation(3)]
    })
  },
  'travel-loch-3-4': {
    continue: x => ({
      label: '물 아래 있던 것',
      outcomes: [
        { value: 'J / M · 가라앉은 티탄 유물', when: x.cards[0] && x.cards[0].value >= 11 },
        { value: 'A–10 · 수초나 모래톱 같은 자연물', when: x.cards[0] && x.cards[0].value <= 10 }
      ]
    })
  },
  'travel-loch-7-8': {
    continue: x => ({
      label: '물살의 방향',
      outcomes: [
        { value: '♥ / ♦ · 앞으로 2경로 더 이동', when: suitIs(x, '♥', '♦'), actions: [move('물살에 실려 도착한 곳', { mode: 'paths', min: 2, max: 2 })] },
        { value: '♣ / ♠ · 뒤로 1경로 이동', when: suitIs(x, '♣', '♠'), actions: [move('떠밀려 돌아간 곳', { mode: 'back', paths: 1 })] }
      ]
    })
  },
  'travel-loch-9-10-spring': {
    rescue: () => ({ actions: [move('뭍에 내려 주기', { mode: 'nearest', place: 'land' })] })
  },
  'travel-loch-9-10-autumn': {
    'leave-it': x => ({
      label: '그대로 둔 식물의 행방',
      outcomes: [
        { value: '♥ / ♦ · 저절로 사그라듦', when: suitIs(x, '♥', '♦') },
        {
          value: '♣ / ♠ · 마구 퍼짐 · 겨울까지 이곳 영약재 희귀도 +3',
          when: suitIs(x, '♣', '♠'),
          actions: [condition('rampant', '겨울까지 이곳 영약재 희귀도 +3', here(x, CODES.rampantGrowth))]
        }
      ]
    })
  },
  'travel-loch-9-10-winter': {
    skate: () => ({
      label: '스케이트를 타고 더 갈까요?',
      outcomes: [
        { value: '물길을 따라 더 가기 · 최대 2구간', actions: [move('스케이트로 도착한 곳', { mode: 'paths', min: 1, max: 2, waterwayOnly: true })] },
        { value: '여기서 즐기고 멈추기' }
      ]
    })
  },
  'travel-loch-j-spring': {
    race: x => {
      const result = duel(x);
      return {
        label: '경주 결과',
        outcomes: [
          { value: '내가 이김 · 장신구 1개', when: result.win, actions: [trinkets(1)] },
          { value: '새가 이김 · 길드 명성 +1', when: result.lose, actions: [reputation(1)] }
        ]
      };
    }
  },
  'travel-loch-j-autumn': {
    'a-second-chance': x => ({
      label: '말벌을 태울 배',
      outcomes: [
        {
          value: '배에 태워 구하기 · 말벌 동행',
          when: x.facts.toolIds.length === 0 ? undefined : x.facts.toolIds.some(id => id === 'bark-coracle' || id === 'adapted-wagon'),
          actions: [joinedBy('wasp', '말벌(Wasp)과 함께하기')]
        },
        {
          value: '태울 배가 없어 안타깝게 지나가기',
          when: x.facts.toolIds.length === 0 ? undefined : !x.facts.toolIds.some(id => id === 'bark-coracle' || id === 'adapted-wagon')
        }
      ]
    })
  },
  'travel-loch-m-autumn': {
    'keep-quiet': () => ({
      followUps: ['여정 조우에서 M 카드(Q·K)를 뽑으면 이 동물과 다시 마주칩니다. 죄가 있다고 생각하면 서로 한 장씩 뽑아 겨루세요. 이기면 가장 가까운 도시를 목적지로 새 여정 목표를 세우고 길드 명성 10을 얻습니다. 지면 동물은 영영 사라집니다.']
    })
  },
  'travel-meadow-j-summer': {
    wait: () => ({ actions: [joinedBy('honeybee', '꿀벌(Honeybee)과 함께하기')] })
  },
  'travel-meadow-7-8': {
    'keep-the-parcel': () => ({
      fields: [pick('parcel-tool', '소포 안에 든 도구', ENCOUNTER_TOOL_OPTIONS)],
      actions: [gainTool('parcel-tool')]
    })
  },
  'travel-meadow-9-10-winter': {
    'challenge-accepted': x => {
      const result = duel(x);
      return {
        label: '통나무 위 겨루기 결과',
        outcomes: [
          { value: '내 카드가 가장 높음 · 트로피(장신구) 1개', when: result.win, actions: [trinkets(1)] },
          { value: '더 높은 카드가 있음 · 눈밭에 풍덩', when: result.lose }
        ]
      };
    }
  },
  'travel-meadow-m-spring': {
    farmpaw: x => {
      const days = x.count('work-days');
      return {
        fields: [pick('work-days', '일손을 보탤 날', amounts(1, 12), '하루에 장신구 1개. 떠날 때 한꺼번에 받습니다.')],
        actions: days > 0 ? [markDays(days), trinkets(days)] : []
      };
    },
    'new-cultivar': () => ({
      actions: [
        give('cultivar', '밭에 나눠 줄 이 지역 밖의 식물 부위', 'plant-reagent'),
        { key: 'cultivar-map', kind: 'record-map-change', label: '이 장소에 새 작물 표시', targetType: 'location', sourceText: 'Mark this Location: you can now Forage for this plant cultivar here.' }
      ]
    })
  },
  'travel-meadow-m-autumn': {
    'help-with-the-harvest': () => ({
      fields: [pick('harvest-part', '수확을 거들고 받을 초원 식물', partOptions(reagent => reagent.type === 'PLANT' && growsIn(reagent, 'Meadow')))],
      actions: [gainPart('harvest-part')]
    })
  },
  'travel-soar-a-2': {
    'follow-the-winds': () => ({ actions: [move('45° 틀어진 바람을 따라 내려앉을 곳', { mode: 'flight-turned', degrees: 45, reach: 1 })] }),
    'quick-descent': () => ({ actions: [move('비행 경로 절반 안에서 내려앉을 곳', { mode: 'flight', part: 'first-half' })] })
  },
  'travel-soar-9-10-spring': { outmanoeuvre: talons },
  'travel-soar-9-10-summer': { continue: talons },
  'travel-soar-9-10-autumn': { continue: talons },
  'travel-soar-9-10-winter': { continue: talons },
  'travel-soar-j-spring': { continue: () => ({}) },
  'travel-soar-j-summer': { continue: () => ({}) },
  'travel-soar-j-autumn': { continue: () => ({}) },
  'travel-soar-m-spring': highAbove,
  'travel-soar-m-summer': highAbove,
  'travel-soar-m-autumn': {
    'fight-the-wind': () => ({}),
    'follow-the-wind': () => ({ actions: [move('바람을 등지고 되날아가 내려앉을 곳', { mode: 'flight-turned', degrees: 180, reach: 2 })] })
  },
  'travel-titan-a-2': {
    'what-a-wind-up': () => ({ actions: [joinedBy('cranky-contraption', '성질 고약한 기계장치(Cranky Contraption)와 함께하기')] })
  },
  'travel-titan-3-4': {
    'a-certain-gorilla': x => ({
      actions: [condition('gorilla', '이곳에서 처음 5나 9를 뽑으면 M 조우로 바꾸기', here(x, CODES.baseCamp))]
    })
  },

  // ------------------------------------------------------------- Forage
  'foraging-bog-4': {
    'new-verse': () => ({
      label: '새 절을 이어 불렀나요?',
      outcomes: [
        { value: '새 절을 지어 함께 불렀다 · 길드 명성 +1', actions: [reputation(1)] },
        { value: '노랫말이 떠오르지 않았다' }
      ]
    })
  },
  'foraging-bog-9-autumn': {
    'bog-bargains': x => ({ actions: [condition('trade', '이곳에서 물물교환 1회 · 2단계 건너뛰기', here(x, CODES.lodgeTrade))] }),
    'pounder-s-take': () => ({
      fields: [pick('ore-part', '찾고 있던 광석', partOptions(reagent => reagent.canonicalName === 'Iron Ore' || reagent.canonicalName === 'Silver Ore'))],
      actions: [gainPart('ore-part')]
    })
  },
  'foraging-bog-10-spring': {
    sail: x => ({
      label: '불어난 물 위에서',
      outcomes: [
        { value: '♥ / ♦ · 인접한 장소로 탈출', when: suitIs(x, '♥', '♦'), actions: [move('탈출한 인접 장소', { mode: 'paths', min: 1, max: 1 })] },
        { value: '♣ / ♠ · 배가 뒤집힘 · 모든 타이머 -1', when: suitIs(x, '♣', '♠'), actions: [timers(-1)] }
      ]
    })
  },
  'foraging-bog-10-summer': {
    dance: () => ({
      label: '거미와 친구가 될까요?',
      outcomes: [
        { value: '곤충 영약재를 주고 친구 되기', actions: [give('spider-food', '거미에게 줄 곤충 영약재', 'insect-reagent'), joinedBy('spider', '거미(Spider)와 함께하기')] },
        { value: '지금은 함께 춤만 추기 · 이곳을 떠날 때까지 따라다녀요', actions: [condition('spider', '다음 이동 전까지 거미가 따라다님', CODES.spiderFollows)] }
      ]
    })
  },
  'foraging-bog-10-autumn': {
    run: x => {
      const result = duel(x);
      return {
        label: '깔따구 떼와의 달리기',
        outcomes: [
          { value: '내가 더 높음 · 채집 포인트 -1', when: result.win, actions: [points(-1)] },
          { value: '깔따구가 더 높음 · 채집 포인트 -3', when: result.lose, actions: [points(-3)] }
        ]
      };
    }
  },
  'foraging-bog-j-autumn': {
    'weather-report': () => ({
      actions: [condition('weather', '다음 이동 전까지 채집 카드마다 날씨 확인 · ♣/♠면 조우를 무시하고 모든 타이머 감소', CODES.weatherReport)]
    })
  },
  'foraging-bog-m-spring': {
    'get-a-better-view': x => ({
      label: '탑에 오른 결과',
      outcomes: [
        { value: '♥ / ♦ · 단단히 버틴 탑 · 채집 포인트 +3', when: suitIs(x, '♥', '♦'), actions: [points(3)] },
        { value: '♣ / ♠ · 기우뚱한 탑 · 가방 물품 하나를 진흙에 빠뜨림', when: suitIs(x, '♣', '♠'), actions: [lostItemByCount(x)] }
      ]
    })
  },
  'foraging-bog-m-winter': {
    bold: x => {
      const result = duel(x, sum);
      return {
        label: '왜가리와의 합계 비교',
        outcomes: [
          { value: '내 합계가 더 높음 · 쫓아내고 길드 명성 +1', when: result.win, actions: [reputation(1)] },
          { value: '왜가리 합계가 더 높음 · 실컷 쪼이고 달아남', when: result.lose }
        ]
      };
    }
  },
  'foraging-forest-a': {
    'new-path': () => ({
      actions: [{ key: 'new-path', kind: 'record-map-change', label: '이곳과 이을 가까운 장소', targetType: 'location', sourceText: 'Draw a new Path from this Location to an unconnected nearby Location.' }]
    })
  },
  'foraging-forest-9-summer': {
    wholesale: x => ({ actions: [condition('trade', '이곳에서 물물교환 1회 · 희귀도 -2', here(x, CODES.wholesaleTrade))] })
  },
  'foraging-forest-9-autumn': {
    'guild-level-is-upstanding-or-higher': () => ({
      label: '찾던 것이 곤충 영약재였나요?',
      outcomes: [
        {
          value: '그렇다 · 요리 하나를 나눠 받기',
          fields: [pick('insect-part', '찾고 있던 곤충 영약재', partOptions(reagent => reagent.type === 'INSECT'))],
          actions: [gainPart('insect-part')]
        },
        { value: '아니다 · 인사만 나누고 지나가기' }
      ]
    })
  },
  'foraging-forest-10-autumn': {
    'the-more-the-merrier': x => ({
      fields: [pick('bug-companion', '졸졸 따라오는 벌레', COMPANION_OPTIONS)],
      actions: COMPANIONS.filter(row => row.canonicalName === x.value('bug-companion'))
        .map(row => joinedBy(row.id, `${row.canonicalName}와(과) 함께하기`))
    })
  },
  'foraging-forest-10-winter': {
    continue: x => ({ actions: [condition('snow', '눈 타이머 4 시작 · 0이 되면 식물·흙·동물 영약재 희귀도 13', `${CODES.snowTimer}:${x.patientId}:4`)] })
  },
  'foraging-forest-j-summer': {
    'give-chase': x => ({
      label: '추격 결과',
      outcomes: [
        { value: '♥ / ♦ · 붙잡아 물건을 되찾음', when: suitIs(x, '♥', '♦') },
        { value: '♣ / ♠ · 놓치고 물건을 잃음', when: suitIs(x, '♣', '♠'), actions: [lostItemByCount(x)] }
      ]
    }),
    'leave-them': x => ({ actions: [lostItemByCount(x)] })
  },
  'foraging-forest-j-autumn': {
    'nut-hunt': x => {
      const result = duel(x);
      return {
        label: '열매 모으기 시합 결과',
        outcomes: [
          { value: '내 카드가 가장 높음 · 장신구 1개', when: result.win, actions: [trinkets(1)] },
          { value: '다른 동물이 이김', when: result.lose }
        ]
      };
    }
  },
  'foraging-forest-j-winter': {
    charity: x => ({
      label: '잔칫집의 도움',
      outcomes: [
        {
          value: '♥ · 숲 영약재 하나를 나눠 받음',
          when: suitIs(x, '♥'),
          fields: [pick('feast-part', '나눠 받을 숲 영약재', partOptions(reagent => growsIn(reagent, 'Forest')))],
          actions: [gainPart('feast-part')]
        },
        { value: '♦ / ♣ / ♠ · 나눠 줄 것이 없음', when: suitIs(x, '♦', '♣', '♠') }
      ]
    })
  },
  'foraging-forest-m-summer': {
    'rescue-young-beast': () => ({
      label: '어린 동물과 나의 몸집',
      outcomes: [
        {
          value: '내가 더 크다 · 들어 올려 구하고 쐐기풀 챙기기',
          fields: [pick('nettle-part', '잘라 낸 쐐기풀 부위', partOptions(reagent => /nettle/i.test(reagent.canonicalName)))],
          actions: [gainPart('nettle-part')]
        },
        { value: '내가 더 작다 · 길을 터 주고 길드 명성 +1', actions: [reputation(1)] }
      ]
    })
  },
  'foraging-forest-m-winter': {
    flee: x => {
      const result = duel(x, sum);
      return {
        label: '추방자에게서 달아난 결과',
        outcomes: [
          { value: '내가 더 높음 · 다치지 않고 탈출', when: result.win },
          {
            value: '추방자가 더 높음 · 다쳐서 이번 여정을 끝냄',
            when: result.lose,
            actions: [move('몸을 누일 가장 가까운 정착지', { mode: 'nearest', place: 'settlement' })],
            followUps: ['심하게 다쳤습니다. 여정 화면에서 이번 겨울 여정을 끝내고 다음 계절까지 쉬세요.']
          }
        ]
      };
    }
  },
  'foraging-loch-2': {
    'catch-of-the-day': () => ({
      fields: [pick('fish-part', '나눠 받은 작은 물고기 부위', partOptions(reagent => reagent.canonicalName === 'Small Fish'))],
      actions: [gainPart('fish-part')]
    })
  },
  'foraging-loch-3': {
    gimme: () => ({
      actions: [gainItem('shiny', '반짝이는 물건 챙기기', { name: 'Shiny Object', weight: 2 })],
      followUps: ['이 물과 이어진 정착지에 반짝이는 물건을 돌려주면 길드 명성 2와 장신구 1개를 받습니다.']
    }),
    'leave-it': () => ({ actions: [points(1)] })
  },
  'foraging-loch-7': {
    continue: x => ({
      label: '연어에게 맞았을 때 나는',
      outcomes: [
        {
          value: '배를 타고 있었다 · 다음 이동까지 Bark Coracle 사용 불가',
          when: x.facts.toolIds.length === 0 ? undefined : x.facts.toolIds.includes('bark-coracle') ? undefined : false,
          actions: [condition('coracle', '다음 이동까지 Bark Coracle 사용 불가', CODES.coracleDisabled)]
        },
        { value: '물가에 있었다 · 물벼락만 맞음' }
      ]
    })
  },
  'foraging-loch-9-winter': {
    'brave-the-ice': x => {
      const value = x.cards[0]?.value;
      const safe = value === undefined ? undefined : value <= x.facts.carry;
      return {
        label: '카드 값과 내 소지 한도 비교',
        outcomes: [
          {
            value: '소지 한도 이하 · 얼음을 건너 찾던 영약재를 얻음',
            when: safe,
            fields: [pick('ice-part', '찾고 있던 영약재', partOptions(reagent => growsIn(reagent, 'Loch')))],
            actions: [gainPart('ice-part')]
          },
          { value: '소지 한도보다 높음 · 물에 빠져 모든 타이머 -2', when: safe === undefined ? undefined : !safe, actions: [timers(-2)] }
        ]
      };
    }
  },
  'foraging-loch-10-winter': {
    'go-fish': () => ({ actions: [gainNamed('small-fish', 'Small Fish · all canonical Parts', '작은 물고기의 모든 부위 얻기')] })
  },
  'foraging-loch-m-spring': {
    nope: () => ({ actions: [condition('danger', '다음 이동 전까지 이곳에서 채집 불가', CODES.noForagingHere)] })
  },
  'foraging-meadow-3': {
    'risk-it': x => ({
      label: '진드기 확인 결과',
      outcomes: [
        { value: '♥ / ♦ · 물리지 않음', when: suitIs(x, '♥', '♦') },
        { value: '♣ / ♠ · 진드기에 물림', when: suitIs(x, '♣', '♠') }
      ]
    })
  },
  'foraging-meadow-7': {
    'follow-your-stomach': () => ({
      actions: [
        gainItem('delicious-food', '맛있는 음식 챙기기 · FAIR 4', meal('Delicious Food', 4, 1)),
        condition('delicious-food', '3일을 표시하면 맛있는 음식이 상함', `${CODES.deliciousFood}:3`)
      ],
      followUps: ['이번 계절의 초원 사교 조우를 하나 뽑아 요리사와의 만남으로 이어 가세요.']
    })
  },
  'foraging-meadow-9-summer': {
    trampled: () => ({ actions: [condition('trampled', '다음 이동 전까지 이곳 식물 희귀도 +2', CODES.trampledPlants)] })
  },
  'foraging-meadow-10-spring': {
    'roadside-negotiation': x => ({
      label: '농부의 대답',
      outcomes: [
        {
          value: '♥ / ♦ · 수레를 뒤져도 좋다고 함',
          when: suitIs(x, '♥', '♦'),
          fields: [
            pick('weed-part', '골라낼 봄철 초원 영약재 · 희귀도 6 이하', partOptions(reagent => growsIn(reagent, 'Meadow')
              && reagent.seasonAvailability.Spring !== 'Unavailable' && reagent.baseRarity <= 6)),
            pick('weed-count', '챙길 개수', amounts(1, 12), '내가 들 수 있는 만큼만 챙길 수 있습니다.')
          ],
          actions: Array.from({ length: x.count('weed-count') }, (_, index) => ({
            ...gainPart('weed-part', `고른 영약재 ${index + 1}`), key: `gain:weed-${index + 1}`
          }))
        },
        { value: '♣ / ♠ · 갈 길이 바쁘다며 거절', when: suitIs(x, '♣', '♠') }
      ]
    })
  },
  'foraging-meadow-10-autumn': {
    'fog-turned': () => ({}),
    bump: x => ({
      label: '안개 속에서 부딪친 상대',
      outcomes: [
        {
          value: '♥ / ♦ · 반가운 얼굴 · 찾던 영약재 하나',
          when: suitIs(x, '♥', '♦'),
          fields: [pick('fog-part', '찾고 있던 영약재', partOptions(reagent => growsIn(reagent, 'Meadow')))],
          actions: [gainPart('fog-part')]
        },
        { value: '♣ / ♠ · 가방을 낚아챈 앞발 · 장신구 -1', when: suitIs(x, '♣', '♠'), actions: [trinkets(-1)] }
      ]
    })
  },
  'foraging-meadow-10-winter': {
    'hot-toddy': () => ({ actions: [timers(-1)] }),
    'continue-in-the-cold': () => ({
      actions: [condition('cold', '감기 타이머 6 시작 · 채집할 때만 줄고 0이 되면 달력에 2일 표시', `${CODES.coldTimer}:6`)]
    })
  },
  'foraging-mountain-5': {
    continue: () => ({
      label: '돌무더기의 공물을 가져갈까요?',
      outcomes: [
        { value: '두고 간다' },
        { value: '장신구 하나를 가져간다', actions: [trinkets(1)] },
        {
          value: 'ELSEWHERE 영약재 부위 하나를 가져간다',
          fields: [pick('cairn-part', '공물로 놓인 ELSEWHERE 영약재', partOptions((_, part) => part.tags.some(tag => tag.tag === 'ELSEWHERE')))],
          actions: [gainPart('cairn-part')]
        }
      ]
    })
  },
  'foraging-mountain-9-autumn': {
    'sniff-and-listen': () => ({ actions: [condition('senses', '다음 이동 전까지 도구로 얻는 추가 채집 포인트 없음', CODES.noToolPoints)] })
  },
  'foraging-mountain-9-summer': {
    'follow-in-their-hoofsteps': () => ({
      fields: [pick('shed-part', '염소들이 흘린 큰짐승 부위', partOptions(reagent => /behemoth/i.test(reagent.canonicalName)))],
      actions: [gainPart('shed-part')]
    })
  },
  'foraging-mountain-9-winter': {
    kite: () => ({
      actions: [gainItem('kite', '구조용 연 챙기기', { name: 'Kite', weight: 1 })],
      followUps: ['산악 장소를 지날 때 연을 날리면 가장 가까운 정착지로 곧장 이동합니다. 질환을 돌보는 중이었다면 길드 명성 3을 잃습니다.']
    })
  },
  'foraging-mountain-j-spring': {
    'down-the-scree': () => ({ actions: [condition('scree', '다음 이동 전까지 이곳에서 채집 불가', CODES.noForagingHere)] }),
    'on-flitting-wings': () => ({})
  },
  'foraging-mountain-j-summer': {
    'take-part': () => ({ actions: [timers(-1)] })
  },
  'foraging-mountain-j-winter': {
    hold: x => ({
      label: '재채기를 참았나요?',
      outcomes: [
        { value: '♥ · 꾹 참고 무사히 지나감', when: suitIs(x, '♥') },
        { value: '♦ / ♣ / ♠ · 에취! 눈에 파묻혀 모든 타이머 -2', when: suitIs(x, '♦', '♣', '♠'), actions: [timers(-2)] }
      ]
    })
  },
  'foraging-titan-m-spring': { 'resolve-bakar-visit': bakarVisit },
  'foraging-titan-m-summer': { 'resolve-bakar-visit': bakarVisit },
  'foraging-titan-m-autumn': { 'resolve-bakar-visit': bakarVisit },
  'foraging-titan-m-winter': { 'resolve-bakar-visit': bakarVisit },

  // ------------------------------------------------------------- Social
  'social-bog-noonhill-♦': {
    'keen-eye': () => ({
      fields: [pick('plucked-part', '몰래 꺾을 식물 부위 · 희귀도 6 이상', partOptions(reagent => reagent.type === 'PLANT' && reagent.baseRarity >= 6))],
      actions: [gainPart('plucked-part')]
    }),
    'connoisseur-of-scents': x => {
      const count = x.count('scent-count');
      const fields = Array.from({ length: count }, (_, index) => pick(
        `scent-part-${index + 1}`, `받을 식물 부위 ${index + 1}`, partOptions(reagent => reagent.type === 'PLANT')
      ));
      return {
        fields: [pick('scent-count', '가방에 담을 식물 부위 수', amounts(1, 12), '내가 들 수 있는 만큼만 담을 수 있습니다.'), ...fields],
        actions: [
          give('musk', '꽃집 주인에게 건넬 티탄 사향 부스러기', { reagentId: 'reagent-musk-scrapings' }),
          ...fields.map(field => gainPart(field.id, field.label.replace('받을 ', '')))
        ]
      };
    }
  },
  'social-bog-spring-♣': { continue: () => ({}) },
  'social-bog-summer-♣': {
    demonstration: () => ({
      actions: [
        timers(-1),
        gainItem('iris-oil', 'Iris Oil 얻기 · NERVES 2', {
          name: 'Iris Oil',
          type: 'reagent',
          weight: 1 / 3,
          usesRemaining: 1,
          customReagent: { baseRarity: 1, targetTag: 'NERVES', preparation: 'Applied', potency: 2, uses: 1, reagentType: 'PLANT' }
        })
      ]
    })
  },
  'social-forest-odoak-♦': {
    'irresistible-bargain': () => ({
      fields: [pick('bargain-tool', '상인에게서 받을 도구', ENCOUNTER_TOOL_OPTIONS)],
      actions: [give('bargain', '상인에게 내줄 도구', 'listed-tool'), gainTool('bargain-tool')]
    }),
    'impulse-purchase': x => {
      const tag = x.value('foreign-tag');
      const type = x.value('foreign-type');
      const method = x.value('foreign-method');
      const name = x.value('foreign-name').trim();
      return {
        fields: [
          { id: 'foreign-name', type: 'free-text', label: '외지 영약재의 이름', required: true },
          pick('foreign-type', '영약재 종류', ['PLANT', 'ANIMAL', 'INSECT', 'EARTH', 'TITAN']),
          pick('foreign-tag', '이 영약재의 약효', [...RULE_TAGS]),
          pick('foreign-method', '조제법', ['USED', 'GROUND', 'CRUSHED', 'BOILED', 'BREWED', 'CHEWED', 'APPLIED', 'COOKED', 'DISTILLED'],
            '이 조제법에 맞는 도구가 있어야 치료제에 쓸 수 있습니다.')
        ],
        actions: [pay(2), ...(name && tag && type && method ? [gainItem('foreign', `${name} · ${tag} 2 얻기`, foreignReagent(name, type as ReagentDefinition['type'], tag as RuleTag, method))] : [])]
      };
    }
  },
  'social-forest-winter-♣': {
    'hauling-the-winter-log': () => ({
      // p.197 names "Burned Wood", which has no Reagent page of its own; its ash and charcoal are p.137's Doused Bonfires.
      fields: [pick('ash-part', '한증막 재에서 챙길 부위', partOptions(reagent => reagent.canonicalName === 'Doused Bonfires'))],
      actions: [gainPart('ash-part')]
    })
  },
  'social-loch-newdam-♦': {
    'mother-o-fruits': x => {
      const choice = x.value('fruit-prep');
      const cooked = choice.startsWith('요리');
      return {
        fields: [pick('fruit-prep', '제철 과일을 어떻게 쓸까요?', ['그대로 쓰기 · FAIR 2', '요리하기 · FAIR 3'])],
        actions: choice ? [gainItem('fruit', '제철 과일 얻기', {
          ...meal('Fruit', cooked ? 3 : 2, 1 / 3),
          customReagent: {
            baseRarity: 1, targetTag: 'FAIR', preparation: cooked ? 'Cooked' : 'Used', potency: cooked ? 3 : 2, uses: 1, reagentType: 'PLANT'
          }
        })] : []
      };
    }
  },
  'social-loch-vessel-♥': { 'cat-lairds': () => ({}) },
  'social-loch-vessel-♦': {
    lockdown: () => ({ actions: [give('breath', '격리된 가족에게 줄 BREATH 영약재', { tags: ['BREATH'] }), reputation(1)] })
  },
  'social-meadow-settlement-♥': { 'inspect-bags': () => ({}) },
  'social-meadow-autumn-♣': { arbitrate: () => ({}) },
  'social-mountain-spoolkeep-♦': {
    woolworks: () => ({
      fields: [pick('wool-part', '씻어 낸 털에서 챙길 큰짐승 부위', partOptions(reagent => /behemoth/i.test(reagent.canonicalName)))],
      actions: [gainPart('wool-part')]
    })
  },
  'social-mountain-winter-♠': {
    'a-warm-stone': x => (x.facts.hasPatient ? { actions: [points(1)] } : {})
  },
  'social-glasswall-♦': { 'greet-griph': () => ({}) }
};

export const hasEncounterOutcomeSpec = (ownerId: string, choiceId: string): boolean => (
  Boolean(SPECS[ownerId]?.[choiceId])
);

// ------------------------------------------------------------- draft glue

const CARD_VALUE_LABELS = ['A · 1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J · 11', 'Q/K (M) · 12'];

interface CardLock { fieldId: string; pick: (x: SpecContext, options: string[]) => string | number | string[] }

const lockSuit = (fieldId: string): CardLock => ({
  fieldId,
  pick: (x, options) => options.filter(option => option.split(' · ')[0].includes(x.cards[0].suit))
});

const lockDuel = (fieldId: string, score = best): CardLock => ({
  fieldId,
  pick: (x, options) => {
    const result = duel(x, score);
    return options.filter((_, index) => (index === 0 ? result.win : result.lose));
  }
});

/** Results whose sheet already existed before the table above: the same cards now decide those rows too. */
const CARD_LOCKS: Record<string, CardLock> = {
  'travel-bog-5-6/draw-and-pass-the-branches': {
    fieldId: 'branch-beaten-card-result',
    pick: (x, options) => options[x.cards[0].value < 5 ? 0 : x.cards[0].value < 10 ? 1 : 2]
  },
  'travel-forest-j-winter/hurry-forwards': {
    fieldId: 'piledriver-card-result',
    pick: (x, options) => options[x.cards[0].suit === '♥' ? 0 : x.cards[0].suit !== '♦' ? 3 : x.facts.bagWeight <= 4 ? 1 : 2]
  },
  'travel-forest-m-winter/cold-shoulder': lockSuit('cold-shoulder-suit'),
  'travel-loch-5-6/grabby-paws': lockDuel('grabby-paws-result'),
  'travel-mountain-9-10-spring/deep-breath': lockSuit('pretty-prickles-card-result'),
  'foraging-bog-2/dig': { fieldId: 'ancient-salvage-card-result', pick: (x, options) => options[x.cards[0].value >= 10 ? 0 : 1] },
  'foraging-bog-j-spring/follow-it': { fieldId: 'butterfly-card-value', pick: x => x.cards[0].value },
  'foraging-bog-m-autumn/instant-trial': lockDuel('duchy-of-deer-result'),
  'foraging-forest-10-summer/nap': lockSuit('siesta-card-result'),
  'foraging-loch-10-winter/fish-some-more': lockSuit('ice-fishing-card-result'),
  'foraging-meadow-4/creep-away': lockSuit('winged-hunter-card-result'),
  'foraging-mountain-3/luck': { fieldId: 'pleasant-surprise-card-value', pick: x => CARD_VALUE_LABELS[x.cards[0].value - 1] },
  'foraging-mountain-9-summer/debate-the-goats': lockSuit('goat-debate-card-result'),
  'foraging-mountain-10-autumn/blood-to-blood': lockDuel('howl-fight-result', sum),
  'social-mountain-autumn-♣/go-panning': lockSuit('panning-card-result'),
  'foraging-titan-5/flee-and-resolve': {
    fieldId: 'not-cat-result',
    pick: (x, options) => {
      const [mine, cat, second] = x.cards;
      if (x.cards.length < 2) return options;
      if (mine.value > cat.value) return options[0];
      if (!second) return mine.value === cat.value ? options : options.slice(1);
      return mine.value + second.value >= cat.value ? options[1] : options[2];
    }
  }
};

const contextOf = (draft: ManualEffectDraft): SpecContext => ({
  cards: draft.context.encounterCards || [],
  facts: draft.context.facts || EMPTY_FACTS,
  season: draft.context.season,
  locationId: draft.context.locationId || 'current',
  patientId: draft.context.patientId || 'none',
  value: id => String(draft.inputValues[id] ?? ''),
  count: id => {
    const value = Number(draft.inputValues[id]);
    return Number.isInteger(value) && value > 0 ? value : 0;
  }
});

/** Writes the result the cards already decided into the field the older sheets read. */
export const seedOutcomeFromCards = (draft: ManualEffectDraft, choiceId: string): ManualEffectDraft => {
  const x = contextOf(draft);
  const lock = CARD_LOCKS[`${draft.ownerId}/${choiceId}`];
  if (!lock || x.cards.length === 0) return draft;
  const field = draft.inputFields.find(row => row.id === lock.fieldId);
  const result = lock.pick(x, field?.options || []);
  const decided = Array.isArray(result) ? (result.length === 1 ? result[0] : undefined) : result;
  const extra: Record<string, string | number> = draft.ownerId === 'foraging-titan-5' && x.cards[3]
    ? { 'not-cat-final-card': CARD_VALUE_LABELS[x.cards[3].value - 1] }
    : {};
  return decided === undefined && Object.keys(extra).length === 0
    ? draft
    : { ...draft, inputValues: { ...draft.inputValues, ...extra, ...(decided === undefined ? {} : { [lock.fieldId]: decided }) } };
};

/** Leaves only the results the drawn cards allow, so another row cannot be chosen by mistake. */
export const limitOutcomeToCards = (draft: ManualEffectDraft, choiceId: string): ManualEffectDraft => {
  const x = contextOf(draft);
  const lock = CARD_LOCKS[`${draft.ownerId}/${choiceId}`];
  if (!lock || x.cards.length === 0) return draft;
  return {
    ...draft,
    inputFields: draft.inputFields.map(field => {
      if (field.id !== lock.fieldId || !field.options) return field;
      const result = lock.pick(x, field.options);
      const allowed = (Array.isArray(result) ? result : [String(result)]).filter(option => field.options!.includes(option));
      return allowed.length > 0 ? { ...field, options: allowed } : field;
    })
  };
};

const isHarmful = (action: PrintedCanonicalActionTemplate): boolean => {
  if (action.cost) return false;
  const amount = action.amount || 0;
  if (action.kind === 'modify-days') return amount > 0;
  if (action.kind === 'remove-inventory' || action.kind === 'set-foraging-points') return true;
  if (action.kind === 'record-condition') return !BENEFICIAL_CONDITION.test(action.fixedTarget || '');
  return action.kind.startsWith('modify-') && amount < 0;
};

const BENEFICIAL_CONDITION = new RegExp([
  CODES.doubledForaging, CODES.lodgeTrade, CODES.wholesaleTrade, CODES.baseCamp, CODES.dastardsWarning
].map(code => code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));

/** Printed protection waives harm but never the price of an option the traveller chose. */
export const withoutProtectedHarm = (draft: ManualEffectDraft): ManualEffectDraft => {
  if (!draft.context.protection) return draft;
  const actions = draft.context.protection === 'all' ? [] : draft.actionTemplates.filter(action => !isHarmful(action));
  if (actions.length === draft.actionTemplates.length) return draft;
  const ids = new Set(actions.map(action => action.id));
  return {
    ...draft,
    actionTemplates: actions,
    canonicalActions: actions.map(action => action.label),
    selectedActionIds: draft.selectedActionIds.filter(id => ids.has(id))
  };
};

export interface ScopedOutcome {
  fields: PrintedResolutionInput[];
  inputDefaults: Record<string, string>;
  actions: PrintedCanonicalActionTemplate[];
  followUps: string[];
}

export const scopeOutcomeSpec = (draft: ManualEffectDraft, choiceId: string): ScopedOutcome | null => {
  const build = SPECS[draft.ownerId]?.[choiceId];
  if (!build) return null;
  const x = contextOf(draft);
  const spec = build(x);
  const decided = spec.outcomes?.filter(row => row.when !== false) || [];
  const rows = decided.length > 0 ? decided : spec.outcomes || [];
  const chosen = rows.length === 1
    ? rows[0]
    : rows.find(row => row.value === currentTermsKo(x.value(ENCOUNTER_OUTCOME_INPUT_ID)));
  const outcomeField: PrintedResolutionInput[] = spec.outcomes
    ? [pick(ENCOUNTER_OUTCOME_INPUT_ID, spec.label || '장면의 결과', rows.map(row => row.value))]
    : [];
  return {
    fields: [...outcomeField, ...(spec.fields || []), ...(chosen?.fields || [])],
    inputDefaults: chosen ? { [ENCOUNTER_OUTCOME_INPUT_ID]: chosen.value } : {},
    actions: [...(spec.actions || []), ...(chosen?.actions || [])].map(({ key, sourceText, ...action }) => ({
      required: true,
      ...action,
      id: `${draft.ownerId}:outcome:${choiceId}:${key}`,
      sourceText: sourceText || ''
    })),
    followUps: [...(spec.followUps || []), ...(chosen?.followUps || [])]
  };
};

/** The single result the cards settled on, and the field that holds it. */
export const decidedOutcome = (draft: ManualEffectDraft | null): { fieldId: string; value: string } | null => {
  if (!draft?.context.encounterChoiceId) return null;
  const lock = CARD_LOCKS[`${draft.ownerId}/${draft.context.encounterChoiceId}`];
  const field = draft.inputFields.find(row => row.id === ENCOUNTER_OUTCOME_INPUT_ID || row.id === lock?.fieldId);
  const value = field ? draft.inputValues[field.id] : undefined;
  return field?.options?.length === 1 && typeof value === 'string' && value ? { fieldId: field.id, value } : null;
};

/** Every row, for coverage tests. */
export const encounterOutcomeSpecKeys = (): Array<[string, string]> => (
  Object.entries(SPECS).flatMap(([ownerId, choices]) => Object.keys(choices).map(choiceId => [ownerId, choiceId] as [string, string]))
);
