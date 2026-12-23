import { describe, expect, it } from 'vitest';
import { PRINTED_EFFECT_BY_OWNER, createManualEffectDraft, resolveManualEffectTransaction } from './rules';
import { ENCOUNTERS } from './rules/data/encounters';
import { setManualEffectEncounterChoice, setManualEffectInput } from './manualEffectDraftState';
import { followUpCardPlan } from './followUpCards';
import { validateTobogganMovement } from './rules/tobogganEncounter';

const state = {
  reputation: 3, trinkets: 0, calendarDays: 1, calendarMaxDays: 7, foragingPoints: 0, inventory: [], patient: null,
  conditions: [], pendingFollowUps: [], appliedTransactionIds: [], companions: [], companionCapacity: 1
};
const draftFor = (ownerId: string, choiceId: string) => setManualEffectEncounterChoice(choiceId, 1)(createManualEffectDraft(
  PRINTED_EFFECT_BY_OWNER.get(ownerId)!, 'encounter', {
    season: 'Spring', encounterCards: [], facts: { trinkets: 0, reputation: 3, carry: 5, bagWeight: 0, toolIds: [], hasPatient: false }
  } as never, 1
));

describe('scenes that used to leave the player with nothing to press', () => {
  it.each([
    ['social-loch-autumn-♣', 'working-for-a-snack', /Clams/], // p.203 "Decrease any Timers by 1"
    ['social-bog-summer-♣', 'demonstration', /Iris Oil/] // p.192 "reduce any active Timers by 1"
  ])('%s still hands over its gift when no Timer is running', (ownerId, choiceId, gift) => {
    const result = resolveManualEffectTransaction({ draft: draftFor(ownerId, choiceId), transactionId: 't', state });
    expect(result.messages).toEqual([]);
    expect(result.value?.nextState.inventory.some(item => gift.test(item.name))).toBe(true);
  });

  it('lets a traveller with nothing to trade walk away from the pearl (p.202)', () => {
    const draft = draftFor('social-loch-spring-♣', 'a-clammy-deal');
    const field = draft.inputFields.find(row => row.id === 'clammy-payment')!;
    const decline = field.options!.find(option => /지나가기/.test(option))!;
    expect(decline).toBeTruthy();
    const result = resolveManualEffectTransaction({
      draft: setManualEffectInput('clammy-payment', decline)(draft), transactionId: 't', state
    });
    expect(result.messages).toEqual([]);
    expect(result.value?.nextState.inventory).toEqual([]);
  });

  it('sleds to the nearest land below when every adjacent place is a Mountain (p.93 “a nearby non-Mountain Location”)', () => {
    const graph = {
      peak: { id: 'peak', region: 'Mountain', neighbors: ['ridge'] },
      ridge: { id: 'ridge', region: 'Mountain', neighbors: ['peak', 'wood'] },
      wood: { id: 'wood', region: 'Forest', neighbors: ['ridge', 'field'] },
      field: { id: 'field', region: 'Meadow', neighbors: ['wood'] }
    };
    expect(validateTobogganMovement(graph, 'peak', 'wood').status).toBe('valid');
    expect(validateTobogganMovement(graph, 'peak', 'field').status).toBe('invalid');
  });

  it('draws the card that decides what lies below the muddy water (p.82)', () => {
    const encounter = ENCOUNTERS.find(row => row.id === 'travel-loch-3-4')!;
    expect(followUpCardPlan({ encounter, choiceId: 'continue', cards: [], toolIds: [] })?.count).toBe(1);
  });
});
