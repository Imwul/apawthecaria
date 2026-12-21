import { describe, expect, it } from 'vitest';
import { encounterChoiceAvailability } from '../encounterEngine';
import { planForagingEncounterTransaction } from '../foragingEncounterTransactionPlanner';
import type { ForagingEncounterTransactionState } from '../foragingEncounterTransactions';
import type { EngineInventoryItem } from '../gameplay';
import { ENCOUNTERS } from './encounters';
import { PASS_BY_CHOICE_ID } from './printedEncounterOverrides';

/** The poorest traveller the rules allow: only their own Jaws and Paws, no Trinkets, no name. */
const emptyPawed = {
  reputation: 0,
  trinkets: 0,
  conditions: [],
  travellingWithWagon: false,
  availableToolIds: [],
  inventory: [
    { id: 'jaws', name: 'Jaws', type: 'tool', weight: 0, quantity: 1, canonicalToolId: 'teeth' },
    { id: 'paws', name: 'Paws', type: 'tool', weight: 0, quantity: 1, canonicalToolId: 'paws' }
  ] as EngineInventoryItem[],
  hasWatercraft: false,
  canFly: false,
  locationId: 'here'
};

const foragingState: ForagingEncounterTransactionState = {
  revision: 1, reputation: 0, trinkets: 0, foragingPoints: 0, inventory: [], patient: null, tools: [],
  companions: [], conditions: [], deliveries: [], sainDeClawsQuests: [], appliedTransactionIds: []
};

describe('every scene has a way on', () => {
  it('keeps at least one choice open for a traveller with nothing to give', () => {
    const stuck = ENCOUNTERS
      .filter(encounter => encounter.choices.length > 0
        && !encounter.choices.some(choice => encounterChoiceAvailability(choice, emptyPawed).available))
      .map(encounter => encounter.id);
    expect(stuck).toEqual([]);
  });

  it('lets the traveller walk on from every optional Foraging scene', async () => {
    const optional = ENCOUNTERS.filter(encounter => encounter.encounterType === 'foraging'
      && encounter.choices.some(choice => choice.id === PASS_BY_CHOICE_ID));
    expect(optional.length).toBeGreaterThan(5);
    for (const encounter of optional) {
      const plan = await planForagingEncounterTransaction({
        encounterId: encounter.id, choiceId: PASS_BY_CHOICE_ID, transactionId: 'walk-on', state: foragingState,
        secondaryCards: [], locationId: 'here', calendarDaysTotal: 80, daysMarkedAtEncounterStart: 1,
        companionCapacity: 1, locationOptions: []
      }, async () => null);
      expect(plan.status, encounter.id).toBe('not-applicable');
    }
  });

  it('does not read a scene sentence as a choice', () => {
    expect(ENCOUNTERS.find(row => row.id === 'social-meadow-spring-♠')?.choices.map(choice => choice.id))
      .toEqual(['floral-beastlore']);
  });
});
