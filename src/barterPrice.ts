import { settleKoreanParticles } from './localization/koreanRuleTerms';

export interface BarterPayment { trinkets: number; reputation: number; inventoryItemIds: string[] }

/** Every way of making up exactly what is owed (p.35), Trinkets first, with what each one leaves behind. */
export const barterPayments = (
  owed: number,
  items: ReadonlyArray<{ id: string; name: string; value: number }>,
  trinkets: number,
  reputation: number
): Array<{ payment: BarterPayment; words: string; left: string }> => owed <= 0 ? [] : Array.from({ length: items.length + 1 }, (_, count) => {
  const given = items.slice(0, count);
  const rest = owed - given.reduce((sum, item) => sum + item.value, 0);
  if (rest < 0) return [];
  return Array.from({ length: rest + 1 }, (_, points) => ({ given, trinkets: rest - points, reputation: points }));
}).flat().filter(row => row.trinkets <= trinkets && row.reputation <= reputation).map(row => ({
  payment: { trinkets: row.trinkets, reputation: row.reputation, inventoryItemIds: row.given.map(item => item.id) },
  words: [
    ...row.given.map(item => item.name),
    ...(row.trinkets > 0 ? [`장신구 ${row.trinkets}개`] : []),
    ...(row.reputation > 0 ? [`길드 명성 ${row.reputation}`] : [])
  ].join(', '),
  left: `남는 장신구 ${trinkets - row.trinkets}개${row.reputation > 0 ? `, 길드 명성 ${reputation - row.reputation}` : ''}`
}));

/** Every card is worth at least 1, so a lower Rarity asks for nothing. */
const anyCardWill = (rarity: number) => rarity <= 1;

/** How rare the Part is in this place, with what made it so. */
export const barterRarityWords = (rarity: number, base: number, reasons: readonly string[]): string => anyCardWill(rarity)
  ? `여기서는 흔해서 어떤 카드가 나와도 받아요${reasons.length > 0 ? ` (기본 희귀도 ${base}, ${reasons.join(', ')})` : ''}`
  : `희귀도 ${rarity}${reasons.length > 0 ? ` (기본 ${base}, ${reasons.join(', ')})` : ''}`;

/** What turning the card can bring, said before it is turned. */
export const barterCardAim = (rarity: number): string => anyCardWill(rarity)
  ? '여기서는 흔한 재료라 어떤 카드가 나와도 받아요.' : `희귀도 ${rarity} 이상이면 그냥 받고, 모자라면 그만큼 값을 치러요.`;

/** The second card (p.35): "If the Value ties or exceeds the Reagent's Rarity, you Barter successfully". */
export const barterCardStory = (value: number, rarity: number): string => {
  const card = `카드 값은 ${value}.`;
  if (value < rarity) return `${card} 희귀도 ${rarity}에 ${rarity - value}만큼 모자라요. 값을 더 치르면 받을 수 있어요.`;
  if (anyCardWill(rarity)) return `${card} 여기서는 흔한 재료라 어떤 카드가 나와도 괜찮았어요. 바로 바꾸기로 했어요.`;
  return settleKoreanParticles(value === rarity
    ? `${card} 희귀도 ${rarity}와(과) 같아서 바로 바꾸기로 했어요.` : `${card} 희귀도 ${rarity}보다 높아서 바로 바꾸기로 했어요.`);
};
export const barterPaidStory = (rarity: number, owed: number): string => `희귀도 ${rarity}에 모자란 ${owed}만큼 값을 치르고 물건을 바꿨어요.`;
export const barterLeftStory = (rarity: number, owed: number): string => `희귀도 ${rarity}에 ${owed}만큼 모자랐지만 값을 치르지 않고 빈손으로 돌아섰어요.`;
