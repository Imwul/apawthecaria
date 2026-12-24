import { describe, expect, it } from 'vitest';
import { ENCOUNTER_CONDITION_CODES, consumeEncounterConditionsOnMove, storedEncounterCondition } from './encounterConditionRuntime';
import { befriendFollowingSpider, isSpiderFollowing, spiderGifts } from './followingSpider';
import { REAGENTS } from './data/reagents';
import type { EngineInventoryItem } from './gameplay';

const partOf = (type: 'INSECT' | 'PLANT', id: string, quantity = 1): EngineInventoryItem => {
  const reagent = REAGENTS.find(row => row.type === type)!;
  return { id, name: reagent.canonicalName, type: 'reagent', weight: 1 / 3, quantity, canonicalReagentId: reagent.id, preparationId: reagent.preparations[0].id };
};
const following = storedEncounterCondition('foraging-bog-10-summer', ENCOUNTER_CONDITION_CODES.spiderFollows);
const bee = { instanceId: 'bee', companionId: 'honeybee', pathsTravelled: 3, seasonsTravelled: 0, usedThisJourney: false, pendingForage: null, pendingForageDraws: 0 };
const stateWith = (over: Partial<Parameters<typeof befriendFollowingSpider>[0]['state']> = {}) => ({
  inventory: [partOf('PLANT', 'leaf'), partOf('INSECT', 'bug', 2)], companions: [], companionCapacity: 1, conditions: [following, 'kept'], appliedTransactionIds: [], ...over
});

describe('p.157: the spider follows until you Move On, and an INSECT Part befriends it', () => {
  it('follows after the dance and stays behind on the next Move', () => {
    expect(isSpiderFollowing([following])).toBe(true);
    expect(isSpiderFollowing(consumeEncounterConditionsOnMove([following]))).toBe(false);
    expect(isSpiderFollowing([])).toBe(false);
  });
  it('takes only INSECT Parts', () => {
    expect(spiderGifts(stateWith().inventory).map(item => item.id)).toEqual(['bug']);
    expect(befriendFollowingSpider({ transactionId: 't', state: stateWith(), itemId: 'leaf' }).status).toBe('invalid');
  });
  it('spends one Part, joins as a Companion and stops merely following', () => {
    const { value } = befriendFollowingSpider({ transactionId: 't', state: stateWith(), itemId: 'bug' });
    expect(value!.inventory.find(item => item.id === 'bug')!.quantity).toBe(1);
    expect(value!.companions.map(row => row.companionId)).toEqual(['spider']);
    expect(value!.conditions).toEqual(['kept']);
    expect(value!.appliedTransactionIds).toEqual(['t']);
    expect(befriendFollowingSpider({ transactionId: 'again', state: value!, itemId: 'bug' }).status).toBe('invalid');
  });
  it('sends an old Companion back to the wild when there is no room (p.70)', () => {
    const full = stateWith({ companions: [bee] });
    expect(befriendFollowingSpider({ transactionId: 't', state: full, itemId: 'bug' }).status).toBe('invalid');
    const swapped = befriendFollowingSpider({ transactionId: 't', state: full, itemId: 'bug', leavingInstanceId: 'bee' });
    expect(swapped.value!.companions.map(row => row.companionId)).toEqual(['spider']);
    const roomy = befriendFollowingSpider({ transactionId: 't', state: { ...full, companionCapacity: 2 }, itemId: 'bug' });
    expect(roomy.value!.companions.map(row => row.companionId)).toEqual(['honeybee', 'spider']);
  });
});
