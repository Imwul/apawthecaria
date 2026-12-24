import { formatReagentItemName } from './foragingInventoryPresentation';
import { BARROW_DELVE_BY_ID, delveCountsAttempts, isPotentPoisonPart, type BarrowDelveId } from './rules/data/barrows';
import { REAGENT_BY_ID } from './rules/data/reagents';
import type { RuleTag } from './rules/types';

/** A Reagent Part in the Bag, as a Barrow's Challenge looks at it. */
export interface DelvePart {
  /** One piece; the pieces of a stack share an itemId. */
  id: string;
  itemId: string;
  reagentId: string;
  /** The printed name of the Part. */
  part: string;
  name: string;
  rarity: number;
  tags: Array<{ tag: RuleTag; value: number }>;
}

export const DELVE_OFFER: Partial<Record<BarrowDelveId, string>> = {
  'uneasy-sleep': '향 피우기', 'bellies-of-many': '잔칫상 차리기', 'inside-job': '조제물 건네기'
};

export const delvePartsOf = (bag: ReadonlyArray<{ id: string; name: string; type?: string; canonicalReagentId?: string; preparationId?: string; qty?: number }>): DelvePart[] => bag.flatMap(item => {
  const reagent = item.canonicalReagentId ? REAGENT_BY_ID.get(item.canonicalReagentId) : undefined;
  const preparation = reagent?.preparations.find(row => row.id === item.preparationId);
  return item.type === 'reagent' && reagent && preparation
    ? Array.from({ length: Math.max(1, item.qty || 1) }, (_, index) => ({
      id: index ? `${item.id}#${index + 1}` : item.id, itemId: item.id, reagentId: reagent.id, part: preparation.name,
      name: `${formatReagentItemName(item.name, reagent.id, preparation.id)}${index ? ` (${index + 1}개째)` : ''}`,
      rarity: reagent.baseRarity, tags: preparation.tags.map(({ tag, value }) => ({ tag, value }))
    }))
    : [];
});

/** p.120 counts dishes that are each strong enough; p.118 and p.121 add everything up. */
const countsDishes = (delveId: BarrowDelveId) => delveId === 'bellies-of-many';
const requirements = (delveId: BarrowDelveId) => BARROW_DELVE_BY_ID.get(delveId)?.requiredTags || [];
const potency = (part: DelvePart, tag: RuleTag) => part.tags.filter(row => row.tag === tag).reduce((sum, row) => sum + row.value, 0);
const dishes = (parts: readonly DelvePart[], tag: RuleTag, value: number) => parts.filter(part => part.tags.some(row => row.tag === tag && row.value >= value)).length;

export const delvePartHelps = (delveId: BarrowDelveId, part: DelvePart): boolean => delveId === 'potent-poison'
  ? isPotentPoisonPart(part.reagentId, part.part)
  : requirements(delveId).some(row => countsDishes(delveId) ? dishes([part], row.tag, row.value) > 0 : potency(part, row.tag) > 0);

/** What is still missing from these Parts, in words. */
export const delveShortfall = (delveId: BarrowDelveId, parts: readonly DelvePart[]): string[] => requirements(delveId).flatMap(row => {
  if (countsDishes(delveId)) {
    const missing = (row.count || 1) - dishes(parts, row.tag, row.value);
    return missing > 0 ? [`[${row.tag} ${row.value}]${missing > 1 ? ` ${missing}개` : ''}`] : [];
  }
  const missing = row.value - parts.reduce((sum, part) => sum + potency(part, row.tag), 0);
  return missing > 0 ? [`[${row.tag} ${missing}]`] : [];
});

/**
 * p.33: the Bags are checked before any Timer decreases, so the search that completes the Remedy costs no hours.
 * Potent Poison has nothing to create; its mercenaries strike when the Timer runs out (p.122).
 */
export const delveFinishedBy = (delveId: BarrowDelveId, before: readonly DelvePart[], after: readonly DelvePart[]): boolean =>
  (delveId === 'uneasy-sleep' || delveId === 'bellies-of-many')
  && delveShortfall(delveId, after).length === 0 && delveShortfall(delveId, before).length > 0;

/** What a basket of Parts does to the Timer, where that is worth knowing before it is taken. */
export const delveClockNote = (
  { delveId, timer }: { delveId: BarrowDelveId; timer: number }, hours: number, bag: readonly DelvePart[], basket: readonly DelvePart[]
): string => delveCountsAttempts(delveId) ? ''
  : delveFinishedBy(delveId, bag, [...bag, ...basket]) ? '재료가 다 모여서 고분 타이머는 그대로예요'
    : hours >= timer ? '고분 타이머가 다 돼요' : '';

/** What can be done with a finished Challenge before its hours pass. */
export const DELVE_FINISHED: Partial<Record<BarrowDelveId, string>> = {
  'uneasy-sleep': '재료가 다 모였어요. 채집에 든 시간이 흐르기 전에 지금 향을 피울 수 있어요.',
  'bellies-of-many': '재료가 다 모였어요. 채집에 든 시간이 흐르기 전에 지금 잔칫상을 차릴 수 있어요.'
};

/** How the Bag stands against the Challenge. */
export const delveStanding = (delveId: BarrowDelveId, parts: readonly DelvePart[]): string => {
  const rows = requirements(delveId).map(row => countsDishes(delveId)
    ? `[${row.tag} ${row.value}] ${Math.min(row.count || 1, dishes(parts, row.tag, row.value))}/${row.count || 1}`
    : `[${row.tag} ${parts.reduce((sum, part) => sum + potency(part, row.tag), 0)}]/[${row.tag} ${row.value}]`);
  return rows.length > 0 ? `지금 가진 것: ${rows.join(', ')}` : '';
};

const DELVED = 'barrow-delved:';
/** p.116: a stop at a Barrow is one Delve. After it the Journey goes on; the mark is gone with the next Move. */
export const withDelveDone = (conditions: readonly string[], barrowId: string): string[] => [...new Set([...conditions, `${DELVED}${barrowId}`])];
export const isDelveDoneMark = (condition: string): boolean => condition.startsWith(DELVED);

/** The Barrow this stop is about, or nothing once its Delve is over. */
export const barrowToDelve = <T extends { id: string; locationName: string; removed?: boolean }>(
  s: { barrows?: readonly T[]; currentLocationName: string; manualConditions?: readonly string[] }
): T | undefined => (s.barrows || []).find(barrow => !barrow.removed && barrow.locationName === s.currentLocationName
  && !(s.manualConditions || []).includes(`${DELVED}${barrow.id}`));
