import type { JourneyEndingOutcome, JourneyGoalId, JourneyGoalTally, JourneyState } from './rules/journeyEngine';
import type { ChoiceOption } from './choiceLayout';

/** What the pages of a Journey's first and last day say. Nothing here decides a rule. */

/** Saves keep the printed English title; the pages call the Goal by its Korean name. */
const GOAL_NAMES: Record<string, string> = {
  'Self Discovery': '자아 성찰',
  Partnership: '길동무 우대',
  Responsibility: '길드의 책임',
  Survey: '자연 조사',
  Injury: '긴급 치료',
  Inspiration: '영감 수집',
  Knowledge: '의학 연구 자료',
  Justice: '호송 및 정의',
  Restock: '영약재 보충',
  Closure: '마음의 정리',
  Finality: '마지막 작별',
  Wanderlust: '방랑벽'
};
export const journeyGoalName = (title: string | undefined): string => GOAL_NAMES[title || ''] || title || '';

/** p.20–21: why such a Goal comes up. */
export const GOAL_PURPOSE: Partial<Record<JourneyGoalId, string>> = {
  'self-discovery': '내 안에서 무언가 달라졌어요. 세상을 돌아보고 낯선 동물을 만나다 보면 생각이 가라앉을지도 몰라요.',
  partnership: '요즘 길동무와 조금 멀어진 것 같아요. 함께 걸으며 다시 가까워질 때예요.',
  responsibility: '동료 약제사들이 있어서 여기까지 왔어요. 이번에는 내가 길드의 이름을 지킬 차례예요.',
  survey: '길드 동료가 이곳저곳의 땅과 풀을 견주어 봐 달라고 부탁했어요.',
  injury: '크게 다친 동물이 있어요. 저편에서 돌아오게 하거나 편히 떠나게 해 줄 재료가 필요해요.',
  inspiration: '집 안의 모든 것이 낡고 따분해졌어요. 새로운 숨결을 들여올 때예요.',
  knowledge: '호기심 많은 바느질꾼이 환자들의 질환을 그린 그림을 부탁했어요.',
  justice: '어떤 동물이 길드의 가장 무거운 벌인 낙인을 앞두고 있어요. 재판에 쓸 증거를 날라야 해요.',
  restock: '은퇴한 길드 식구가 약초와 치료제를 채워 달라는 편지를 보냈어요.',
  closure: '지난 계절에 매듭짓지 못한 일이 마음을 갉아먹고 있어요. 이제 내려놓을 때예요.',
  finality: '아는 동물이 마지막 여행을 준비하고 있어요. 다정한 작별 인사를 하러 가요.',
  wanderlust: '거친 바람이 털에 스며들었어요. 숲 곳곳을 돌아보지 않고는 못 배기겠어요.'
};

const URGENCY_WORDS: Record<JourneyState['urgency']['label'], string> = {
  Relaxed: '느긋하게 다녀와도 돼요.',
  Important: '너무 늦지 않게 다녀와야 해요.',
  Urgent: '서둘러야 해요.',
  Dire: '한시가 급해요.'
};
export const deadlineLines = (urgency: JourneyState['urgency'], reputation: number, rank: string): string[] => [
  `길드 명성이 ${reputation}(${rank})이라 ${urgency.days}일 안에 닿아야 해요. ${URGENCY_WORDS[urgency.label]}`,
  '기한을 넘겨도 여정은 끝나지 않아요. 다만 결말이 뜻밖의 방향으로 흐를 수 있어요.'
];

export const daysLeftText = (used: number, total: number): string => used > total ? `기한을 ${used - total}일 넘김` : `남은 날 ${total - used}일`;

/** Everything a Journey still needs before it can start, in the order the page asks for it. */
export const startWaiting = (draft: {
  destination: 'none' | 'card' | 'unmeasured' | 'set';
  reason: string;
  goal: 'none' | 'unnamed' | 'set';
  helpers?: readonly string[];
}): string[] => [
  ...(draft.destination === 'none' ? ['목적지'] : draft.destination === 'card' ? ['카드에 맞는 목적지'] : draft.destination === 'unmeasured' ? ['목적지까지의 거리'] : []),
  ...(draft.reason.trim() ? [] : ['떠나는 까닭']),
  ...(draft.goal === 'none' ? ['여정 목표'] : draft.goal === 'unnamed' ? ['목표의 이름과 이루는 조건'] : []),
  ...(draft.helpers || [])
];

const DIRECTIONS: Record<string, string> = { '♥': '북쪽(지도 위쪽)', '♦': '남쪽(지도 아래쪽)', '♣': '동쪽(지도 오른쪽)', '♠': '서쪽(지도 왼쪽)' };
/** p.19, for a card already read as the table reads it (J 11, Q and K 12). */
export const destinationWords = (suit: string, value: number) => {
  const [title, place, distance] = value <= 6 ? ['가까운 곳', '정착지', '12경로 이하']
    : value <= 9 ? ['먼 곳', '정착지', '13~24경로']
      : ['지평선 너머', '도시', '24경로 이상'];
  return { title, place, distance, sentence: `${DIRECTIONS[suit] || suit}에 있는 ${place} 가운데 ${distance} 떨어진 곳으로 가요.` };
};

/** Nearest first; places without a known road after them, by name. */
export const byDistance = <T extends { name: string; paths: number | null }>(rows: readonly T[]): T[] =>
  [...rows].sort((left, right) => (left.paths ?? Infinity) - (right.paths ?? Infinity) || left.name.localeCompare(right.name, 'ko'));

/** How far the Goal has come, in one line. */
export const goalStanding = (state: { journey?: { goalId?: string; startReputation?: number } | null; reputation?: number }, tally: JourneyGoalTally, arrived = false): string => {
  const left = tally.total - tally.done;
  if (left <= 0) return arrived ? '조건을 모두 채웠어요.' : '조건을 채웠어요. 이대로 목적지까지!';
  if (state.journey?.goalId === 'responsibility') return `출발할 때 ${state.journey.startReputation} · 지금 ${state.reputation ?? 0} · ${left} 더 필요해요`;
  if (tally.total === 1) return arrived ? '가방에 없어요.' : '아직 가방에 없어요';
  if (tally.tag) return `${tally.tag} ${tally.done}개로 가장 많아요 · ${left}개 더`;
  const unit = tally.regions ? '곳' : '번';
  return `${tally.total}${unit} 가운데 ${tally.done}${unit} · ${left}${unit} ${arrived ? '모자라요' : '남았어요'}`;
};

export const arrivalLines = (journey: { origin: string; destination: string; days: number; limit: number }): string[] => {
  const { origin, destination, days, limit } = journey;
  const spent = days === 0 ? '떠난 그날' : `${days}일 만에`;
  return [
    origin ? `${origin}에서 길을 떠나 ${spent} ${destination}에 닿았어요.` : `${spent} ${destination}에 닿았어요.`,
    days > limit ? `기한 ${limit}일을 ${days - limit}일 넘겼어요. 너무 늦은 걸까요?`
      : days === limit ? `기한 ${limit}일을 꼭 맞춰 닿았어요.`
        : `기한 ${limit}일보다 ${limit - days}일 일찍 닿았어요.`
  ];
};

/** p.38. The player judges; the app only says what its records show. */
export const endingOptions = (met: boolean, stakes: boolean): ChoiceOption[] => [
  { value: 'success', label: `목표를 이루었어요 · ${met ? '앱의 기록으로도 이루었어요' : '앱의 기록으로는 아직이지만, 스스로 이루었다고 여기면 골라요'}${stakes ? '. 길드 명성이 5 올라요' : ''}` },
  { value: 'partial', label: '일부만 이루었어요 · 반쯤 이룬 일이 무엇을 바꾸었을까요' },
  { value: 'failure', label: `이루지 못했어요 · 그것도 이 여정의 이야기예요${stakes ? '. 길드 명성이 3 내려가요' : ''}` },
  { value: 'abandoned', label: '목표를 내려놓았어요 · 도중에 마음을 바꾸었어요' }
];

const OUTCOME_SENTENCE: Record<JourneyEndingOutcome, (goal: string) => string> = {
  success: goal => `‘${goal}’을(를) 이루었어요.`,
  partial: goal => `‘${goal}’을(를) 일부만 이루었어요.`,
  failure: goal => `‘${goal}’을(를) 이루지 못했어요.`,
  abandoned: goal => `‘${goal}’을(를) 내려놓았어요.`
};
export const endingSentence = (outcome: JourneyEndingOutcome, goal: string): string => OUTCOME_SENTENCE[outcome](goal || '여정 목표');

/** p.38, the questions to look back with. */
export const LOOKING_BACK: Record<JourneyEndingOutcome, string> = {
  success: '이 결말은 누구에게 도움이 되었나요? 떠날 때 그렸던 모습 그대로였나요?',
  partial: '반쯤 이룬 일이 지금 형편을 어떻게 바꾸었나요? 가장 뜻밖이었던 순간은 언제였나요?',
  failure: '일부러 그런 건가요? 그건 나에 대해 무엇을 말해 주나요?',
  abandoned: '길에서 만난 무엇이 목표를 다르게 보게 했나요? 떠날 때와 지금의 나는 어떻게 다른가요?'
};

/** The first answer that can still be given: this Journey's, or else last time's. */
export const helperAnswer = (options: readonly ChoiceOption[], ...answers: Array<string | null | undefined>): string =>
  answers.find(answer => answer && options.some(option => option.value === answer)) || '';

/** p.18: the player says what time of year the first Journey starts in. Later ones follow the Downtime before them. */
export const isFirstJourney = (s: { completedSeasons?: number; journeyChronicles?: readonly unknown[]; journeyActive?: boolean; downtimeRequired?: boolean; downtimeCompleted?: boolean }): boolean =>
  !s.completedSeasons && !s.journeyChronicles?.length && !s.journeyActive && !s.downtimeRequired && !s.downtimeCompleted;

export const FIRST_SEASONS: ChoiceOption[] = [
  { value: 'Spring', label: '봄 · 풀이 돋고 큰짐승은 아직 자요. 첫 여정에 권하는 계절이에요' },
  { value: 'Summer', label: '여름' }, { value: 'Autumn', label: '가을' }, { value: 'Winter', label: '겨울' }
];
