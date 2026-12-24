import type { EncounterOutcomeCard, EncounterOutcomeFacts } from './rules';
import type { EncounterDefinition } from './rules/types';
import { contestGap, type FollowUpCardPlan } from './followUpCards';
import { getRuleCardValue } from './rules/cards';
import { koreanParticle } from './localization/koreanRuleTerms';
import type { SecondaryDrawCard } from './secondaryCardHistory';

export interface ChoiceBranch { when: string; then: string }
export interface SceneChoice {
  id: string;
  /** What the player does, on the button. */
  action: string;
  /** What it costs and gives, under the action. */
  detail: string;
  /** One line per printed condition or card result. */
  branches: ChoiceBranch[];
  disabledReason?: string;
}

/** "라벨 — 내용" plus one "조건 — 내용" line per result, as the reviewed Korean texts are written. */
export const splitChoiceText = (text: string): Pick<SceneChoice, 'action' | 'detail' | 'branches'> => {
  const [first = '', ...rest] = text.split('\n').map(line => line.trim()).filter(Boolean);
  const cut = first.indexOf(' — ');
  const details = [cut > 0 ? first.slice(cut + 3) : ''];
  const branches: ChoiceBranch[] = [];
  rest.forEach(line => {
    const at = line.indexOf(' — ');
    if (at > 0 && at <= 40) branches.push({ when: line.slice(0, at), then: line.slice(at + 3) });
    // A closing sentence after the results belongs to every result, not to the last one.
    else details.push(line);
  });
  return { action: cut > 0 ? first.slice(0, cut) : first, detail: details.filter(Boolean).join(' '), branches };
};

const CARD_NAMES: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
export const cardValueName = (value: number): string => CARD_NAMES[value] || String(value);
export const cardName = (card: { suit: string; value: number }): string => `${card.suit} ${cardValueName(card.value)}`;

const rangeHolds = (condition: string, card: { suit: string; value: number }, facts?: Pick<EncounterOutcomeFacts, 'bagWeight'>): boolean | null => {
  const value = getRuleCardValue(card);
  if (/[♥♦♣♠]/u.test(condition)) {
    // p.81 "Heart, or a Diamond while carrying 4 or less".
    return condition.split(/,\s*(?:또는)?|\s또는\s(?=짐)/u).some(part => {
      const weight = part.match(/짐 무게가 (\d+)(?:이|가|를|을)?\s*(이하|넘)/u);
      return part.includes(card.suit) && (!weight || !facts
        || (weight[2] === '이하' ? facts.bagWeight <= Number(weight[1]) : facts.bagWeight > Number(weight[1])));
    });
  }
  const below = condition.match(/^(\d+) 미만$/u);
  if (below) return value < Number(below[1]);
  const atLeast = condition.match(/^(\d+) 이상$/u);
  if (atLeast) return value >= Number(atLeast[1]);
  const atMost = condition.match(/^(\d+) 이하$/u);
  if (atMost) return value <= Number(atMost[1]);
  const span = condition.match(/^(A|\d+)\s*[-–~]\s*(\d+)$/u);
  if (span) return value >= (span[1] === 'A' ? 1 : Number(span[1])) && value <= Number(span[2]);
  const faces = condition.split(/\s*(?:또는|\/|,)\s*/u);
  if (faces.every(face => /^(?:A|J|M|\d+)$/u.test(face))) return faces.includes(value === 12 ? 'M' : cardValueName(value));
  return null;
};

const isWin = (condition: string): boolean | null => {
  if (/^(?:승리|이김|이겼|내 카드가 (?:더|가장) 높음)/u.test(condition)) return true;
  if (/^(?:패배|짐$|졌|내 카드가 (?:더 낮음|가장 높지 않음))/u.test(condition)) return false;
  return null;
};

/** The printed line the drawn cards point at, or null when the cards leave more than one open. */
export const matchBranch = (
  branches: readonly ChoiceBranch[],
  cards: readonly SecondaryDrawCard[],
  gap: number | null,
  facts?: Pick<EncounterOutcomeFacts, 'bagWeight'>
): ChoiceBranch | null => {
  if (cards.length === 0) return null;
  const hits = branches.filter(branch => {
    const won = isWin(branch.when);
    if (won !== null) return gap !== null && gap !== 0 && won === gap > 0;
    return rangeHolds(branch.when, cards[0], facts) === true;
  });
  return hits.length === 1 ? hits[0] : null;
};

const MINE = /^내 (?:카드|석궁|무기.*|덩치)$/u;
const OWNER_NAMES: Record<string, Record<string, string>> = {
  'travel-loch-j-spring': { 새: '물새' }
};

export interface SceneCard { suit: string; value: number; owner: string; mine: boolean }

/** Every drawn card with the name of whoever drew it. */
export const nameCards = (cards: readonly SecondaryDrawCard[], plan: FollowUpCardPlan | null, encounterId: string): SceneCard[] => (
  cards.map((card, index) => {
    const owner = plan?.owners[index] || '';
    const mine = MINE.test(owner);
    const base = owner.replace(/ \d+$/u, '');
    return {
      suit: card.suit,
      value: card.value,
      owner: owner === '내 카드' ? '나' : OWNER_NAMES[encounterId]?.[base] || base,
      mine
    };
  })
);

const total = (cards: readonly EncounterOutcomeCard[]): number => cards.reduce((sum, card) => sum + card.value, 0);
/** The face of the card that counts; a Queen and a King count the same. */
const highest = (cards: readonly SceneCard[]): string => cardValueName([...cards].sort((left, right) => getRuleCardValue(right) - getRuleCardValue(left))[0]?.value || 0);

/** Who won, in one sentence. Null when the cards are not a contest. */
export const contestVerdict = (
  plan: FollowUpCardPlan | null,
  named: readonly SceneCard[]
): { gap: number; sentence: string } | null => {
  if (!plan || !plan.deciding.some(card => card.mine) || !plan.deciding.some(card => card.mine === false)) return null;
  const size = plan.deciding.length;
  const last = named.slice(-size);
  const mine = plan.deciding.filter(card => card.mine);
  const theirs = plan.deciding.filter(card => !card.mine);
  const rival = last.find(card => !card.mine)?.owner || '상대';
  const summed = plan.score === 'sum';
  const gap = contestGap(plan.deciding, plan.score || 'best');
  const levels = named.length > size ? '비겨서 다시 뽑았어요. ' : '';
  const read = (rows: readonly EncounterOutcomeCard[], own: boolean) => summed ? String(total(rows)) : highest(last.filter(card => card.mine === own));
  const measure = summed ? '합계 ' : mine.length + theirs.length > 2 ? '가장 높은 카드 ' : '';
  const compared = `(${measure}나 ${read(mine, true)} · ${rival} ${read(theirs, false)})`;
  if (gap === 0) return { gap, sentence: `서로 비겼어요 ${compared}.` };
  return { gap, sentence: `${levels}${gap > 0 ? '내가' : `${rival}${koreanParticle(rival, '이')}`} 이겼어요 ${compared}.` };
};

/**
 * Choices that only sort travellers by reputation or wagon ask nothing: exactly one of them is
 * already true. Returns that one, or null when the player has something to decide.
 */
export const conditionDecidedChoice = (
  choices: EncounterDefinition['choices'],
  isAvailable: (choice: EncounterDefinition['choices'][number]) => boolean,
  facts: { reputation: number }
): { id: string; reason: string } | null => {
  if (choices.length < 2) return null;
  const keys = choices.map(choice => Object.keys(choice.requirements || {}));
  if (!keys.every(row => row.length > 0 && row.every(key => ['minGuildReputation', 'maxGuildReputation', 'travellingWithWagon'].includes(key)))) return null;
  const open = choices.filter(isAvailable);
  if (open.length !== 1) return null;
  const requirement = open[0].requirements!;
  return {
    id: open[0].id,
    reason: 'travellingWithWagon' in requirement
      ? requirement.travellingWithWagon ? '지금 마차와 함께 다니고 있어요.' : '지금은 마차 없이 다니고 있어요.'
      : `지금 길드 명성은 ${facts.reputation}${/[2459]$/.test(String(facts.reputation)) ? '예요' : '이에요'}.`
  };
};

// ------------------------------------------------------------- what changed

export interface SceneSnapshot {
  daysUsed: number;
  daysTotal: number;
  reputation: number;
  trinkets: number;
  foragingPoints: number;
  items: Array<{ key: string; name: string; quantity: number }>;
  timers: Array<{ id: string; patient: string; ailment: string; current: number; active: boolean }>;
  /** Unfinished ailments being treated, by a stable id. */
  patients: Array<{ id: string; name: string }>;
  place: string;
  companions: string[];
  marks: Array<{ id: string; place: string; label: string }>;
  paths: Array<{ id: string; from: string; to: string }>;
  promises: Array<{ id: string; text: string }>;
  /** Lasting effects the app now keeps in mind, in the player's words when it has them. */
  lasting: string[];
  /** Every condition the campaign keeps, by its internal name; never shown. */
  remembered: readonly string[];
  traits: { speed: number; carry: number };
  /** Places the player's map shows as Titan Ruins since this campaign began. */
  ruins: string[];
  journeyActive: boolean;
  /** The next scene tells why the Journey ended. */
  endingToCome: boolean;
  season: string;
}

const itemGroups = (rows: SceneSnapshot['items']): Map<string, number> => {
  const groups = new Map<string, number>();
  rows.forEach(row => groups.set(row.name, (groups.get(row.name) || 0) + row.quantity));
  return groups;
};
const withCount = (name: string, count: number): string => count > 1 ? `${name} ${count}개` : name;
const joined = (names: string[], particle: string): string => {
  const text = names.map(name => `‘${name}’`).join(', ');
  return `${text}${koreanParticle((names.at(-1) || '').replace(/\s*\([^)]*\)$/u, ''), particle)}`;
};
const after = (before: number, now: number, unit = ''): string => `(${before}${unit} → ${now}${unit})`;

/** What the result did, as sentences in reading order. Nothing here repeats the scene's own text. */
export const describeChanges = (before: SceneSnapshot, now: SceneSnapshot): string[] => {
  const lines: string[] = [];
  if (before.place !== now.place) lines.push(`${joined([now.place], '으로')} 왔어요.`);
  if (now.season !== before.season) lines.push(`${joined([before.season], '이')} 지나고 ${joined([now.season], '이')} 왔어요.`);
  else if (before.journeyActive && !now.journeyActive && !now.endingToCome) lines.push('여정이 여기서 끝났어요.');
  const days = now.daysUsed - before.daysUsed;
  // A quest starts a calendar of its own; comparing it with the old one says nothing.
  const newCalendar = days < 0 && now.daysTotal !== before.daysTotal;
  const over = now.daysUsed - now.daysTotal;
  const left = over > 0 ? `기한을 ${over}일 넘겼어요.` : `남은 날은 ${-over}일이에요.`;
  if (now.season === before.season && !newCalendar) {
    if (days > 0) lines.push(`${days === 1 ? '하루가' : `${days}일이`} 지났어요. ${left}`);
    if (days < 0) lines.push(`날짜 ${-days}일을 되돌려받았어요. ${left}`);
    const extra = now.daysTotal - before.daysTotal;
    if (extra > 0) lines.push(`쓸 수 있는 날이 ${extra}일 늘었어요. ${left}`);
    if (extra < 0) lines.push(`쓸 수 있는 날이 ${-extra}일 줄었어요. ${left}`);
  }
  const reputation = now.reputation - before.reputation;
  if (reputation) lines.push(`길드 명성이 ${Math.abs(reputation)} ${reputation > 0 ? '올랐어요' : '내려갔어요'} ${after(before.reputation, now.reputation)}.`);
  const trinkets = now.trinkets - before.trinkets;
  if (trinkets) lines.push(`장신구 ${Math.abs(trinkets)}개를 ${trinkets > 0 ? '얻었어요' : '내놓았어요'} ${after(before.trinkets, now.trinkets, '개')}.`);
  const had = itemGroups(before.items);
  const has = itemGroups(now.items);
  const gained = [...has].flatMap(([name, count]) => count > (had.get(name) || 0) ? [withCount(name, count - (had.get(name) || 0))] : []);
  const lost = [...had].flatMap(([name, count]) => count > (has.get(name) || 0) ? [withCount(name, count - (has.get(name) || 0))] : []);
  if (lost.length) lines.push(`${joined(lost, '이')} 가방에서 빠졌어요.`);
  if (gained.length) lines.push(`${joined(gained, '을')} 가방에 넣었어요.`);
  const points = now.foragingPoints - before.foragingPoints;
  if (points) lines.push(`채집 포인트가 ${Math.abs(points)} ${points > 0 ? '늘었어요' : '줄었어요'} ${after(before.foragingPoints, now.foragingPoints)}.`);
  const timers = before.timers.flatMap(timer => {
    const next = now.timers.find(row => row.id === timer.id);
    return timer.active && next && next.current !== timer.current ? [{ timer, next, gap: next.current - timer.current }] : [];
  });
  timers.forEach(({ timer, next, gap }) => lines.push(next.current <= 0
    ? `${timer.patient}의 ${timer.ailment} 타이머가 다 되었어요.`
    : `${timer.patient}의 ${timer.ailment} 타이머가 ${Math.abs(gap)} ${gap > 0 ? '늘어' : '줄어'} ${next.current} 남았어요.`));
  const patients = now.patients.filter(row => !before.patients.some(old => old.id === row.id));
  if (patients.length) lines.push(`${joined(patients.map(row => row.name), '을')} 치료할 차례예요. 치료 기록을 열어 두었어요.`);
  const friends = now.companions.filter(name => !before.companions.includes(name));
  const parted = before.companions.filter(name => !now.companions.includes(name));
  if (parted.length) lines.push(`${joined(parted, '과')} 헤어졌어요.`);
  if (friends.length) lines.push(`${joined(friends, '이')} 새 동행이 되었어요.`);
  if (now.traits.speed !== before.traits.speed) lines.push(`이동 속도가 ${now.traits.speed > before.traits.speed ? '빨라졌어요' : '느려졌어요'} ${after(before.traits.speed, now.traits.speed)}.`);
  if (now.traits.carry !== before.traits.carry) lines.push(`들 수 있는 무게가 달라졌어요 ${after(before.traits.carry, now.traits.carry)}.`);
  const ruins = now.ruins.filter(name => !before.ruins.includes(name));
  if (ruins.length) lines.push(`${joined(ruins, '이')} 티탄 유적으로 지도에 남았어요.`);
  const newPaths = now.paths.filter(row => !before.paths.some(old => old.id === row.id));
  newPaths.forEach(row => lines.push(`지도에 ${row.from}에서 ${row.to}까지 새 길을 그렸어요.`));
  now.marks.filter(row => !before.marks.some(old => old.id === row.id))
    .filter(row => !newPaths.some(path => path.to === row.place || path.from === row.place))
    .forEach(row => lines.push(`지도의 ${row.place}에 적어 두었어요. ${row.label}`));
  now.promises.filter(row => !before.promises.some(old => old.id === row.id))
    .filter(row => /[가-힣]/u.test(row.text))
    .forEach(row => lines.push(`나중에 이어질 일 · ${row.text}`));
  const lasting = now.lasting.filter(row => !before.lasting.includes(row));
  lines.push(...lasting);
  if (!lasting.length && now.remembered.some(row => !before.remembered.includes(row))) lines.push('앞으로도 남는 일이라 기록해 두었어요.');
  return [...new Set(lines)];
};

const NAMED = /‘([^’]+)’/gu;
const LOST_LINE = /(?:헤어졌어요|가방에서 빠졌어요)\.$/u;
const LOSS_TOLD = /망가|해졌/u;
/** A story that said how a helper was lost is not followed by a line that says it is gone. */
export const untoldTwice = (lines: readonly string[]): string[] => lines.filter((line, index) => {
  const names = LOST_LINE.test(line) ? [...line.matchAll(NAMED)].map(row => row[1].replace(/\s*\([^)]*\)$/u, '')) : [];
  return !names.length || !names.every(name => lines.slice(0, index).some(told => LOSS_TOLD.test(told) && told.includes(name)));
});
