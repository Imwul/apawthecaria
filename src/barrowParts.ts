import { formatReagentItemName } from './foragingInventoryPresentation';
import { BARROW_DELVE_BY_ID, POTENT_POISON_REAGENT_IDS, type BarrowDelveId } from './rules/data/barrows';
import { REAGENT_BY_ID } from './rules/data/reagents';
import type { RuleTag } from './rules/types';

/** A Reagent Part in the Bag, as a Barrow's Challenge looks at it. */
export interface DelvePart {
  id: string;
  reagentId: string;
  name: string;
  rarity: number;
  tags: Array<{ tag: RuleTag; value: number }>;
}

export const DELVE_OFFER: Partial<Record<BarrowDelveId, string>> = {
  'uneasy-sleep': '향 피우기', 'bellies-of-many': '잔칫상 차리기', 'inside-job': '조제물 건네기'
};

export const delvePartsOf = (bag: ReadonlyArray<{ id: string; name: string; type?: string; canonicalReagentId?: string; preparationId?: string }>): DelvePart[] => bag.flatMap(item => {
  const reagent = item.canonicalReagentId ? REAGENT_BY_ID.get(item.canonicalReagentId) : undefined;
  const preparation = reagent?.preparations.find(row => row.id === item.preparationId);
  return item.type === 'reagent' && reagent && preparation
    ? [{ id: item.id, reagentId: reagent.id, name: formatReagentItemName(item.name, reagent.id, preparation.id), rarity: reagent.baseRarity, tags: preparation.tags.map(({ tag, value }) => ({ tag, value })) }]
    : [];
});

/** p.120 counts dishes that are each strong enough; p.118 and p.121 add everything up. */
const countsDishes = (delveId: BarrowDelveId) => delveId === 'bellies-of-many';
const requirements = (delveId: BarrowDelveId) => BARROW_DELVE_BY_ID.get(delveId)?.requiredTags || [];
const potency = (part: DelvePart, tag: RuleTag) => part.tags.filter(row => row.tag === tag).reduce((sum, row) => sum + row.value, 0);
const dishes = (parts: readonly DelvePart[], tag: RuleTag, value: number) => parts.filter(part => part.tags.some(row => row.tag === tag && row.value >= value)).length;

export const delvePartHelps = (delveId: BarrowDelveId, part: DelvePart): boolean => delveId === 'potent-poison'
  ? (POTENT_POISON_REAGENT_IDS as readonly string[]).includes(part.reagentId)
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

/** How the Bag stands against the Challenge. */
export const delveStanding = (delveId: BarrowDelveId, parts: readonly DelvePart[]): string => {
  const rows = requirements(delveId).map(row => countsDishes(delveId)
    ? `[${row.tag} ${row.value}] ${Math.min(row.count || 1, dishes(parts, row.tag, row.value))}/${row.count || 1}`
    : `[${row.tag} ${parts.reduce((sum, part) => sum + potency(part, row.tag), 0)}]/[${row.tag} ${row.value}]`);
  return rows.length > 0 ? `지금 가진 것: ${rows.join(', ')}` : '';
};
