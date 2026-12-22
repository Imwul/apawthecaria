import { REAGENT_BY_ID } from './rules/data/reagents';

import type { EngineInventoryItem } from './rules/gameplay';
import type { RuleTag } from './rules/types';

/**
 * The potency the bag can already offer for one tag. Remedy tags do not add up: the strongest
 * single Part decides. FAIR and FOUL are the two that are summed.
 */
export function bagPotency(tag: RuleTag, inventory: readonly EngineInventoryItem[]): number {
  const values = inventory.flatMap(item => {
    const preparation = item.canonicalReagentId
      ? REAGENT_BY_ID.get(item.canonicalReagentId)?.preparations.find(row => row.id === item.preparationId)
      : undefined;
    return preparation?.tags.filter(row => row.tag === tag).map(row => row.value) || [];
  });
  return tag === 'FAIR' || tag === 'FOUL'
    ? values.reduce((sum, value) => sum + value, 0)
    : Math.max(0, ...values);
}
