import { settleKoreanParticles } from './localization/koreanRuleTerms';

/**
 * p.118 Uneasy Sleep: "you must travel at least 3 Paths each time you Move; if you don't, the pursuing
 * Behemoth will catch and eat you! You start with a 2 Path head start, and travelling further than 3
 * Paths will add to this head start." A shorter Move is taken off the head start (the player's ruling);
 * once there is not enough of it left, the player is caught.
 */
export interface Chase { headStart: number }
export interface ChaseTrip { mode: 'move' | 'soar'; paths: number; city: boolean }

const PACE = 3;

/** The chase after this Move: still on, over (null), or the end of it. A City ends it, and no Paths are walked in the air. */
export const chaseAfterMove = (chase: Chase | null | undefined, trip: ChaseTrip): Chase | null | 'caught' => {
  if (!chase || trip.city) return null;
  const headStart = chase.headStart + (trip.mode === 'move' ? trip.paths - PACE : 0);
  return headStart < 0 ? 'caught' : { ...chase, headStart };
};

/** p.118: "Tools like the Crossbow or other benefits can help you escape imminent death." The cheapest goes first. */
export type ChaseEscape = 'crossbow' | 'contraption' | 'blanket';
export const escapeFromChase = (has: { crossbow: boolean; bolts: boolean; contraption: boolean; blanket: boolean }): ChaseEscape | null =>
  has.crossbow && has.bolts ? 'crossbow' : has.contraption ? 'contraption' : has.blanket ? 'blanket' : null;

const WAY_OUT: Record<ChaseEscape, { note: string; line: string; story: string }> = {
  crossbow: { note: '붙잡히지만 석궁을 쏘아 벗어나요. 볼트 하나를 써요', line: '붙잡히면 석궁을 쏘아 벗어나요. 볼트 하나를 쓰고 나면 더는 쫓기지 않아요.', story: '발톱이 등에 닿으려는 순간 석궁을 쏘았어요. 큰짐승이 놀라 달아났어요. 이제 쫓기지 않아요.' },
  contraption: { note: '붙잡히지만 기계장치가 막아 줘요. 기계장치는 망가져요', line: '붙잡히면 성질 고약한 기계장치가 막아 줘요. 기계장치는 망가지지만 더는 쫓기지 않아요.', story: '붙잡히려는 순간 성질 고약한 기계장치가 큰짐승을 막아서다 망가졌어요. 이제 쫓기지 않아요.' },
  blanket: { note: '붙잡히지만 뜨개 담요가 목숨을 지켜 줘요. 담요는 해져요', line: '붙잡히면 뜨개 담요가 목숨을 지켜 줘요. 담요는 해지지만 더는 쫓기지 않아요.', story: '붙잡히려는 순간 뜨개 담요가 기적처럼 목숨을 지켜 냈어요. 담요는 해졌지만 이제 쫓기지 않아요.' }
};
export const chaseEscapeStory = (way: ChaseEscape): string => WAY_OUT[way].story;

/** The Move told afterwards, when the chase goes on or a City ended it. */
export const chaseMoveStory = (before: number, after: Chase | null): string[] => {
  if (!after) return ['도시로 들어서자 큰짐승도 더는 쫓아오지 못해요. 이제 쫓기지 않아요.'];
  if (after.headStart === before) return [];
  return [after.headStart > before ? `멀리 달아나 큰짐승보다 ${after.headStart}경로 앞서게 됐어요.`
    : after.headStart > 0 ? `머뭇거린 사이 큰짐승이 가까워졌어요. 이제 ${after.headStart}경로 앞서 있어요.` : '머뭇거린 사이 큰짐승이 바로 뒤까지 따라왔어요. 다음에 3경로보다 덜 가면 붙잡혀요.'];
};
export const chaseCaughtStory = (from: string, to: string): string[] => [
  settleKoreanParticles(`${from}을(를) 떠나 ${to}(으)로 가던 길에 큰짐승에게 따라잡혔어요.`),
  '몸을 지킬 석궁도, 막아 줄 이도 없었어요. 약제사는 큰짐승에게 잡아먹혔어요.',
  '이번 여정은 여기서 끝나요.'
];

/** What one place does to the head start, said beside that place. */
export const chaseNote = (chase: Chase, trip: ChaseTrip, escape: ChaseEscape | null): string => {
  const after = chaseAfterMove(chase, trip);
  if (after === null) return '도시로 들어가면 더는 쫓기지 않아요';
  if (after === 'caught') return escape ? WAY_OUT[escape].note : '붙잡혀 잡아먹혀요. 여정이 여기서 끝나요';
  if (after.headStart === chase.headStart) return `앞선 거리는 ${chase.headStart}경로 그대로예요`;
  return settleKoreanParticles(after.headStart < chase.headStart
    ? `${trip.paths}경로만 가서 앞선 거리가 ${chase.headStart}에서 ${after.headStart}(으)로 줄어요`
    : `앞선 거리가 ${chase.headStart}에서 ${after.headStart}(으)로 늘어요`);
};

/** The whole rule with the numbers of right now, for the page where the next place is chosen. */
export const chaseLines = (chase: Chase, escape: ChaseEscape | null): string[] => {
  const after = (paths: number) => {
    const row = chaseAfterMove(chase, { mode: 'move', paths, city: false });
    return row && row !== 'caught' ? row.headStart : null;
  };
  const [two, one] = [after(2), after(1)];
  return [
    `큰짐승보다 ${chase.headStart}경로 앞서 있어요. 움직일 때마다 3경로를 가면 그대로이고, 더 멀리 가면 그만큼 더 앞서요.`,
    two === null ? '지금은 3경로보다 덜 가면 바로 붙잡혀요.'
      : `덜 가면 모자란 만큼 따라잡혀요. ${one === null ? `2경로만 가면 ${two}, 1경로만 가면 붙잡혀요.` : `앞선 거리가 2경로만 가면 ${two}, 1경로만 가면 ${one}이 돼요.`}`.replace(/([2459])이 돼요/u, '$1가 돼요'),
    '가까운 곳에 가야 할 때는 아래에서 한 곳씩 이어 멀리 돌아갈 수 있어요.',
    escape ? WAY_OUT[escape].line : '붙잡히면 잡아먹혀서 여정이 끝나요.',
    '도시에 들어가거나 여정이 끝나면 더는 쫓기지 않아요.'
  ];
};
