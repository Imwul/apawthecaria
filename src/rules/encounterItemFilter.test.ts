import { describe, expect, it } from 'vitest';
import { REAGENTS } from './data/reagents';
import { carriedTagTotal, countedBagItem, matchesPrintedItemFilter, spendCarriedItems } from './encounterItemFilter';
import { executeEncounter } from './encounterEngine';
import { ENCOUNTERS } from './data/encounters';
import type { EngineInventoryItem } from './gameplay';

const part = (tag: string, id: string, quantity = 1): EngineInventoryItem => {
  const reagent = REAGENTS.find(row => row.preparations.some(preparation => preparation.tags.some(rule => rule.tag === tag)))!;
  const preparation = reagent.preparations.find(row => row.tags.some(rule => rule.tag === tag))!;
  return {
    id, name: reagent.canonicalName, type: 'reagent', weight: preparation.weight, quantity,
    canonicalReagentId: reagent.id, preparationId: preparation.id
  };
};
const knife: EngineInventoryItem = { id: 'knife', name: 'Belt Knife', type: 'tool', weight: 0, quantity: 1, canonicalToolId: 'belt-knife' };
const paws: EngineInventoryItem = { id: 'paws', name: 'Paws', type: 'tool', weight: 0, quantity: 1, canonicalToolId: 'paws' };

describe('printed Bag losses', () => {
  it('counts down the Bag list past its end and never lands on Jaws or Paws', () => {
    const bag = [paws, knife, part('FAIR', 'fair')];
    expect(countedBagItem(bag, 1)?.id).toBe('knife');
    expect(countedBagItem(bag, 2)?.id).toBe('fair');
    expect(countedBagItem(bag, 11)?.id).toBe('knife');
    expect(countedBagItem([paws], 3)).toBeUndefined();
  });

  it('adds up cumulative tags over every carried copy and spends only the copies handed over', () => {
    const fair = part('FAIR', 'fair', 3);
    const each = carriedTagTotal([{ ...fair, quantity: 1 }], 'FAIR');
    expect(carriedTagTotal([knife, fair], 'FAIR')).toBe(each * 3);
    expect(spendCarriedItems([knife, fair], { fair: 2 })).toEqual([knife, { ...fair, quantity: 1 }]);
    expect(spendCarriedItems([knife, fair], { fair: 3 })).toEqual([knife]);
  });

  it('offers to appease the bear only when the Bags can reach [FAIR 5]', () => {
    const bear = ENCOUNTERS.find(row => row.id === 'foraging-forest-m-spring')!;
    const state = {
      reputation: 0, trinkets: 0, calendarDays: 0, foragingPoints: 0, inventory: [knife], patient: null,
      movementBlocked: false, conditions: [], appliedEffectIds: []
    };
    const attempt = (inventory: EngineInventoryItem[]) => executeEncounter({
      transactionId: 'bear', encounter: bear, choiceId: 'appease', state: { ...state, inventory }
    } as Parameters<typeof executeEncounter>[0]).status;
    expect(attempt([knife])).toBe('invalid');
    expect(attempt([part('FAIR', 'fair', 5)])).toBe('resolved');
  });

  it('lists only Reagents when a scene takes a Reagent', () => {
    expect(matchesPrintedItemFilter(knife, 'reagent')).toBe(false);
    expect(matchesPrintedItemFilter(part('FAIR', 'fair'), { reagentIds: [part('FAIR', 'fair').canonicalReagentId!] })).toBe(true);
  });
});
