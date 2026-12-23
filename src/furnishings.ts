import { numberIs } from './restText';
import { delveRunId, furnishingsUnderWay, suitableFurnishingsReward, type BarrowDelveState } from './rules/barrowEngine';
import { getRuleCardValue, type RuleCard } from './rules/cards';

/** One of the five Reagents of Suitable Furnishings (p.125), in the order the cards were drawn. */
export interface FurnishingWanted {
  place: number;
  rarity: number;
  inBag: boolean;
}

/** Each piece in the Bag stands for one card only, the earliest one it fits. */
export const furnishingsWanted = (rarities: readonly number[], carried: readonly number[]): FurnishingWanted[] =>
  rarities.map((rarity, index) => ({
    place: index + 1, rarity,
    inBag: carried.filter(row => row === rarity).length > rarities.slice(0, index).filter(row => row === rarity).length
  }));

export const furnishingsRewardWords = (timer: number): string => {
  const { trinkets, reputation } = suitableFurnishingsReward(timer);
  return `장신구 ${trinkets}개${reputation > 0 ? `, 길드 명성 ${reputation}` : ''}`;
};

/** What one more hour is worth: when the reward drops next. */
export const furnishingsOutlook = (timer: number): string => timer < 10 ? `${10 - timer}시간을 더 쓰면 ${furnishingsRewardWords(10)}로 줄어요.`
  : timer < 20 ? `${20 - timer}시간을 더 쓰면 ${furnishingsRewardWords(20)}로 줄고 이틀이 지나요.` : '이제 시간을 더 써도 받는 것은 줄지 않아요.';

/** Which of the five no Reagent within reach can answer; one already in the Bag is as good as found. */
export const furnishingsBeyondReach = (rarities: readonly number[], carried: readonly number[], reach: ReadonlySet<number>): number[] =>
  furnishingsWanted(rarities, carried).flatMap(row => row.inBag || reach.has(row.rarity) ? [] : [row.place - 1]);

/** Fills every empty place with the next card a Reagent within reach can answer, setting the others aside (p.125). */
export const drawFurnishingCards = <C extends RuleCard>(places: ReadonlyArray<number | null>, reach: ReadonlySet<number>, draw: () => C): { drawn: Array<{ index: number; card: C }>; setAside: C[] } => {
  const drawn: Array<{ index: number; card: C }> = [];
  const setAside: C[] = [];
  places.forEach((rarity, index) => {
    if (rarity !== null) return;
    let card = draw();
    while (!reach.has(getRuleCardValue(card, 'delve'))) {
      setAside.push(card);
      card = draw();
    }
    drawn.push({ index, card });
  });
  return { drawn, setAside };
};

export const furnishingsSetAsideStory = (/** Printed values: A, 2, … K. */ cards: readonly string[]): string =>
  `${[...new Set(cards)].join(', ')} 카드에 맞는 재료는 구할 길이 없어서, 그런 카드 ${cards.length}장은 치워 두고 새로 뽑았어요.`;

export const furnishingsAgainStory = (drawn: ReadonlyArray<{ index: number; rarity: number }>): string => [
  `${drawn.map(row => `${row.index + 1}번째`).join(', ')} 물건은 구할 길이 없어서 치워 두고 카드를 새로 뽑았어요.`,
  `이제 ${drawn.map((row, order) => `${row.index + 1}번째는 희귀도 ${order === drawn.length - 1 ? numberIs(row.rarity) : row.rarity}`).join(', ')}.`,
  '나머지 물건과 지난 시간은 그대로예요.'
].join(' ');

/** Whether the trade under way still has somebody, or a Delve, to be made for. */
export const barterMayGoOn = <P extends { id: string }>(
  s: { pendingBarter: { patientId: string; delveRunId?: string } | null; activeDelve?: BarrowDelveState | null; patients: readonly P[] },
  inCare: (patient: P) => boolean
): boolean => {
  const { pendingBarter: pending, activeDelve } = s;
  if (!pending) return false;
  if (pending.delveRunId) return Boolean(activeDelve && furnishingsUnderWay(activeDelve) && delveRunId(activeDelve) === pending.delveRunId);
  const patient = s.patients.find(row => row.id === pending.patientId);
  return Boolean(patient && inCare(patient));
};
