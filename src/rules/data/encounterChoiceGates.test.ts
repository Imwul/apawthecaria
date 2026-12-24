import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from './encounters';
import { encounterChoiceAvailability, executeEncounter } from '../encounterEngine';
import { BAKAR_MET_HERE_CONDITION, consumeEncounterConditionsOnMove, guildServiceDiscount } from '../encounterConditionRuntime';
import { hasEncounterOutcomeSpec } from '../../encounterOutcomeSpecs';
import type { EngineInventoryItem } from '../gameplay';

const choice = (encounterId: string, choiceId: string) => {
  const found = ENCOUNTERS.find(row => row.id === encounterId)!.choices.find(row => row.id === choiceId);
  if (!found) throw new Error(`${encounterId}/${choiceId}`);
  return found;
};
const base = { reputation: 20, trinkets: 3, conditions: [], availableToolIds: [] as string[], inventory: [] as EngineInventoryItem[], locationId: 'ruin' };
const open = (encounterId: string, choiceId: string, state: Partial<Parameters<typeof encounterChoiceAvailability>[1]> = {}) => (
  encounterChoiceAvailability(choice(encounterId, choiceId), { ...base, ...state }).available
);
const part = (canonicalReagentId: string, preparationId: string): EngineInventoryItem => ({
  id: preparationId, name: preparationId, type: 'reagent', weight: 0.3, canonicalReagentId, preparationId
});

describe('encounter choices ask only for what the traveller can give', () => {
  it('needs the paid thing in the Bags', () => {
    expect(open('foraging-mountain-10-summer', 'snack-time')).toBe(false);
    expect(open('foraging-mountain-10-summer', 'snack-time', { inventory: [part('reagent-musk-scrapings', 'x')] })).toBe(true);
    expect(open('travel-meadow-9-10-spring', 'pay-with-your-pockets', { trinkets: 0 })).toBe(false);
    expect(open('travel-meadow-9-10-spring', 'pay-with-your-life', { trinkets: 0 })).toBe(true);
    expect(open('foraging-titan-6', 'light')).toBe(false);
    expect(open('foraging-titan-6', 'light', { availableToolIds: ['titan-thingamabob'] })).toBe(true);
    expect(open('foraging-loch-m-autumn', 'face-the-goliath', { availableToolIds: ['crossbow'] })).toBe(false);
    expect(open('foraging-loch-m-autumn', 'face-the-goliath', { availableToolIds: ['crossbow', 'bolts'] })).toBe(true);
  });

  it('opens boats and wings only to those who have them', () => {
    expect(open('travel-loch-j-summer', 'ship-to-ship-combat', { hasWatercraft: false })).toBe(false);
    expect(open('travel-loch-j-summer', 'ship-to-ship-combat', { hasWatercraft: true })).toBe(true);
    // p.84: "If you have a Coracle or adapted Wagon, you can scoop it aboard".
    expect(open('travel-loch-j-autumn', 'a-second-chance', { hasWatercraft: false })).toBe(false);
    expect(open('travel-loch-j-autumn', 'a-second-chance', { hasWatercraft: true })).toBe(true);
    expect(open('foraging-meadow-9-autumn', 'flap-away', { canFly: false })).toBe(false);
    expect(open('foraging-meadow-9-autumn', 'fumble-on', { canFly: false })).toBe(true);
  });

  it('lets Bakar help only in the ruin where you met', () => {
    expect(open('foraging-titan-j-spring', 'helping-hand')).toBe(false);
    expect(open('foraging-titan-j-spring', 'helping-hand', { conditions: [`${BAKAR_MET_HERE_CONDITION}:elsewhere`] })).toBe(false);
    expect(open('foraging-titan-j-spring', 'helping-hand', { conditions: [`${BAKAR_MET_HERE_CONDITION}:ruin`] })).toBe(true);
  });

  it('always leaves at least one way on, even with empty paws', () => {
    const stuck = ENCOUNTERS.filter(encounter => encounter.choices.length > 0 && !encounter.choices.some(row => (
      encounterChoiceAvailability(row, {
        reputation: 0, trinkets: 0, conditions: [], availableToolIds: [], inventory: [],
        hasWatercraft: false, canFly: false, travellingWithWagon: false, locationId: 'here'
      }).available
    ))).map(encounter => encounter.id);
    expect(stuck).toEqual([]);
  });
});

describe('printed results that used to be mentioned but never given', () => {
  it.each([
    ['travel-forest-j-spring', 'find-another-route'],
    ['travel-loch-9-10-spring', 'rescue'],
    ['travel-meadow-j-summer', 'wait'],
    ['foraging-mountain-9-summer', 'follow-in-their-hoofsteps']
  ])('%s / %s asks for its result', (encounterId, choiceId) => {
    expect(choice(encounterId, choiceId).effects.some(row => row.support === 'manual-only')).toBe(true);
    expect(hasEncounterOutcomeSpec(encounterId, choiceId)).toBe(true);
  });

  it('charges the Kite nothing until it is flown', () => {
    expect(choice('foraging-mountain-9-winter', 'kite').effects.every(row => row.support === 'manual-only')).toBe(true);
  });

  it('takes 1 Trinket off Guild Services until the traveller Moves On', () => {
    const encounter = ENCOUNTERS.find(row => row.id === 'social-mountain-settlement-♥')!;
    const done = executeEncounter({
      transactionId: 'shift', encounter, choiceId: 'continue',
      state: { reputation: 0, trinkets: 0, calendarDays: 0, foragingPoints: 0, inventory: [], patient: null, movementBlocked: false, conditions: [], appliedEffectIds: [] }
    });
    const conditions = done.value!.nextState.conditions;
    expect(guildServiceDiscount(conditions)).toBe(1);
    expect(guildServiceDiscount(consumeEncounterConditionsOnMove(conditions))).toBe(0);
  });
});
