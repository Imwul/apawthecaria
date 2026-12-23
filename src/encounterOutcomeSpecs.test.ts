import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from './rules/data/encounters';
import { PRINTED_EFFECT_BY_OWNER, createManualEffectDraft, resolveManualEffectTransaction, type ManualEffectDraft } from './rules';
import type { EncounterOutcomeCard, EncounterOutcomeFacts } from './rules/almanackEngine';
import { manualEffectDraftNeedsPlayerResolution } from './manualEffectQueue';
import { setManualEffectEncounterChoice, setManualEffectInput } from './manualEffectDraftState';
import { ENCOUNTER_OUTCOME_INPUT_ID, decidedOutcome, encounterOutcomeSpecKeys } from './encounterOutcomeSpecs';

const facts = (patch: Partial<EncounterOutcomeFacts> = {}): EncounterOutcomeFacts => ({
  trinkets: 5, reputation: 10, carry: 5, bagWeight: 2, toolIds: [], hasPatient: true, ...patch
});

const sheet = (
  ownerId: string,
  choiceId: string,
  cards: EncounterOutcomeCard[] = [],
  context: Partial<ManualEffectDraft['context']> = {}
): ManualEffectDraft => setManualEffectEncounterChoice(choiceId)(createManualEffectDraft(
  PRINTED_EFFECT_BY_OWNER.get(ownerId)!,
  'encounter',
  { encounterTransactionId: `t:${ownerId}`, continuation: 'none', locationId: 'here', facts: facts(), encounterCards: cards, ...context },
  1
));

describe('encounter outcome table', () => {
  it('only names branches that exist', () => {
    const missing = encounterOutcomeSpecKeys().filter(([ownerId, choiceId]) => (
      !ENCOUNTERS.find(row => row.id === ownerId)?.choices.some(choice => choice.id === choiceId)
    ));
    expect(missing).toEqual([]);
  });

  it('weighs the Kite (p.183) and Delicious Food (p.173) as the book prints them: 1', () => {
    const weightOf = (ownerId: string, choiceId: string) => sheet(ownerId, choiceId).actionTemplates.find(action => action.kind === 'gain-inventory')?.item?.weight;
    expect(weightOf('foraging-mountain-9-winter', 'kite')).toBe(1);
    expect(weightOf('foraging-meadow-7', 'follow-your-stomach')).toBe(1);
    // p.166 prints two full circles: the text layer reads them as "11".
    expect(weightOf('foraging-loch-3', 'gimme')).toBe(2);
  });

  it('lets the drawn suit decide the row instead of offering every row', () => {
    const tool = sheet('travel-bog-a-2', 'follow-the-trail', [{ suit: '♦', value: 4 }]);
    expect(decidedOutcome(tool)?.value).toContain('♦');
    expect(tool.inputFields.find(field => field.id === ENCOUNTER_OUTCOME_INPUT_ID)?.options).toHaveLength(1);
    expect(tool.actionTemplates.map(action => action.kind)).toEqual(['gain-inventory']);

    const puddle = sheet('travel-bog-a-2', 'follow-the-trail', [{ suit: '♠', value: 4 }]);
    expect(puddle.actionTemplates).toEqual([expect.objectContaining({ kind: 'modify-days', amount: 1 })]);

    const shortcut = sheet('travel-bog-a-2', 'follow-the-trail', [{ suit: '♥', value: 4 }]);
    expect(shortcut.actionTemplates).toEqual([expect.objectContaining({ kind: 'extend-calendar', amount: 1 })]);
  });

  it('cannot be talked into another row once the card is on the table', () => {
    const puddle = sheet('travel-bog-a-2', 'follow-the-trail', [{ suit: '♣', value: 4 }]);
    const forged = setManualEffectInput(ENCOUNTER_OUTCOME_INPUT_ID, '♥ · 숨은 지름길')(puddle);
    expect(forged.actionTemplates).toEqual([expect.objectContaining({ kind: 'modify-days', amount: 1 })]);
  });

  it('closes a text-only result without a follow-up sheet but still reports it', () => {
    const won = sheet('foraging-forest-j-summer', 'give-chase', [{ suit: '♥', value: 8 }]);
    expect(manualEffectDraftNeedsPlayerResolution(won)).toBe(false);
    expect(decidedOutcome(won)?.value).toContain('되찾음');
  });

  it('waives harm under protection but keeps the gift', () => {
    const lost = sheet('foraging-forest-j-summer', 'give-chase', [{ suit: '♠', value: 8 }], { protection: 'negative' });
    expect(lost.actionTemplates).toEqual([]);
    const gift = sheet('foraging-meadow-10-autumn', 'bump', [{ suit: '♥', value: 8 }], { protection: 'negative' });
    expect(gift.actionTemplates).toHaveLength(1);
    const nothing = sheet('foraging-meadow-10-autumn', 'bump', [{ suit: '♥', value: 8 }], { protection: 'all' });
    expect(nothing.actionTemplates).toEqual([]);
  });

  it('refuses a price the traveller cannot pay', () => {
    const treats = setManualEffectInput('treat-boxes', '2')(sheet('travel-bog-9-10-autumn', 'buy-boxes-of-treats'));
    const buy = (trinkets: number) => resolveManualEffectTransaction({
      draft: { ...treats, resultSummary: '간식을 샀다' },
      transactionId: `treats:${trinkets}`,
      state: {
        reputation: 10, trinkets, calendarDays: 0, foragingPoints: 0, inventory: [], patient: null,
        conditions: [], appliedEffectIds: [], pendingFollowUps: [], appliedTransactionIds: [], records: [], movementBlocked: false
      } as unknown as Parameters<typeof resolveManualEffectTransaction>[0]['state'],
      resolvedAt: 2
    });
    expect(buy(1)).toMatchObject({ status: 'invalid', messages: [expect.stringContaining('장신구가 2개 필요')] });
    const bought = buy(3);
    expect(bought.status).toBe('resolved');
    expect(bought.value?.nextState.trinkets).toBe(1);
    expect(bought.value?.nextState.inventory).toEqual([expect.objectContaining({ quantity: 2 })]);
  });

  it('settles both Odoak market deals on the sheet', () => {
    const state = (inventory: unknown[], trinkets: number) => ({
      reputation: 10, trinkets, calendarDays: 0, foragingPoints: 0, inventory, patient: null,
      conditions: [], appliedEffectIds: [], pendingFollowUps: [], appliedTransactionIds: [], records: [], movementBlocked: false
    }) as unknown as Parameters<typeof resolveManualEffectTransaction>[0]['state'];

    let swap = sheet('social-forest-odoak-♦', 'irresistible-bargain');
    swap = setManualEffectInput('bargain-tool', 'Glass Alembic')(swap);
    const give = swap.actionTemplates.find(action => action.kind === 'remove-inventory')!;
    const carried = { id: 'tent', name: 'Canvas Tent', type: 'tool', canonicalToolId: 'canvas-tent', weight: 2, quantity: 1 };
    const swapped = resolveManualEffectTransaction({
      draft: { ...swap, actionTargets: { ...swap.actionTargets, [give.id]: 'tent' }, resultSummary: '도구를 바꿨다' },
      transactionId: 'odoak:swap', state: state([carried], 0), resolvedAt: 2
    });
    expect(swapped.messages).toEqual([]);
    expect(swapped.value?.nextState.inventory.map(item => item.name)).toEqual(['Glass Alembic']);

    let purchase = sheet('social-forest-odoak-♦', 'impulse-purchase');
    Object.entries({ 'foreign-name': '달꽃', 'foreign-type': 'PLANT', 'foreign-tag': 'SLEEP', 'foreign-method': 'BREWED' })
      .forEach(([id, value]) => { purchase = setManualEffectInput(id, value)(purchase); });
    const bought = resolveManualEffectTransaction({
      draft: { ...purchase, resultSummary: '달꽃을 샀다' }, transactionId: 'odoak:buy', state: state([], 3), resolvedAt: 2
    });
    expect(bought.messages).toEqual([]);
    expect(bought.value?.nextState.trinkets).toBe(1);
    expect(bought.value?.nextState.inventory).toEqual([expect.objectContaining({
      name: '외지 영약재: 달꽃',
      customReagent: expect.objectContaining({ targetTag: 'SLEEP', potency: 2, preparation: 'BREWED' }),
      encounterMetadata: expect.objectContaining({ kind: 'foreign-reagent' })
    })]);
  });
});
