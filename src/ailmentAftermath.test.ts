import { describe, expect, it } from 'vitest';
import { PRINTED_EFFECT_BY_OWNER, createManualEffectDraft } from './rules';
import type { ManualEffectDraft } from './rules/almanackEngine';
import { BEAKS_STAY_INPUT, BEAKS_STAY_OPTIONS, BEDSIDE_HELP, MAWFOAM, bedsideHelpFor, bittenWhileCuring, isMawfoamBite, CHORE_HELP_INPUT, CHORE_HELP_OPTIONS, aftermathTick, cureTellsItself, givingBackAtMost, lossOwnTo, mawfoamLine, scopeAilmentAftermath } from './ailmentAftermath';

const after = (ownerId: string, trigger: 'treatment-success' | 'treatment-failure'): ManualEffectDraft =>
  createManualEffectDraft(PRINTED_EFFECT_BY_OWNER.get(ownerId)!, trigger, {
    encounterTransactionId: 't', patientId: 'p', ailmentInstanceId: 'a', locationId: 'here', continuation: 'ailment-close'
  }, 1);
const changes = (draft: ManualEffectDraft) => draft.actionTemplates
  .filter(action => draft.selectedActionIds.includes(action.id)).map(action => [action.kind, 'amount' in action ? action.amount : null]);

describe('what an Ailment leaves behind', () => {
  it('asks once whether to stay and clean, and only a cleaned den gives the Reputation back (p.110)', () => {
    const asked = scopeAilmentAftermath(after('ailment-monthly-chore', 'treatment-failure'));
    expect(asked.inputFields.map(field => [field.id, field.required])).toEqual([[CHORE_HELP_INPUT, true]]);
    expect(changes(asked)).toEqual([]);
    const answer = (value: string) => scopeAilmentAftermath({ ...asked, inputValues: { [CHORE_HELP_INPUT]: value } });
    expect(changes(answer(CHORE_HELP_OPTIONS[0]))).toEqual([['modify-days', 1], ['modify-reputation', 1]]);
    expect(changes(answer(CHORE_HELP_OPTIONS[1]))).toEqual([]);
    // Changing one's mind takes the results back with it.
    expect(changes(scopeAilmentAftermath({ ...answer(CHORE_HELP_OPTIONS[0]), inputValues: { [CHORE_HELP_INPUT]: CHORE_HELP_OPTIONS[1] } }))).toEqual([]);
  });

  it('gives back no more Reputation than there was to lose (p.110)', () => {
    const helped = scopeAilmentAftermath({ ...after('ailment-monthly-chore', 'treatment-failure'), inputValues: { [CHORE_HELP_INPUT]: CHORE_HELP_OPTIONS[0] } });
    expect(changes(givingBackAtMost(helped, 0))).toEqual([['modify-days', 1], ['modify-reputation', 0]]);
    expect(changes(givingBackAtMost(helped, 1))).toEqual([['modify-days', 1], ['modify-reputation', 1]]);
  });

  it('counts only what this Ailment itself cost, when several went wrong at once', () => {
    expect(lossOwnTo(1, [])).toBe(1);
    expect(lossOwnTo(5, [4])).toBe(1);
    // Two points were all there was, and the Dire Ailment alone would have taken them.
    expect(lossOwnTo(2, [4])).toBe(0);
    expect(lossOwnTo(Infinity, [4])).toBe(Infinity);
  });

  it('is stable: a draft already put this way is not rewritten', () => {
    const once = scopeAilmentAftermath(after('ailment-monthly-chore', 'treatment-failure'));
    expect(scopeAilmentAftermath(once)).toBe(once);
  });

  it('never drops words an older save already holds', () => {
    const saved = after('ailment-smokesnout', 'treatment-success');
    const field = { id: 'narrative-outcome', type: 'free-text' as const, label: '결과', required: true };
    const written: ManualEffectDraft = { ...saved, inputFields: [field], inputValues: { 'narrative-outcome': '불을 껐다' } };
    expect(scopeAilmentAftermath(written).inputValues).toEqual({ 'narrative-outcome': '불을 껐다' });
    expect(scopeAilmentAftermath({ ...written, inputValues: {} }).inputFields).toEqual([]);
  });

  it('leaves everything that is not an aftermath alone', () => {
    const draft = { ...after('ailment-monthly-chore', 'treatment-failure'), ownerType: 'encounter' as const };
    expect(scopeAilmentAftermath(draft)).toBe(draft);
  });

  it('says in plain words what the cure and the struggle did', () => {
    expect(cureTellsItself('ailment-bad-idea')).toBe(true);
    // The fire is fought and the tooth is made while the Patient is still in care, not after.
    expect(cureTellsItself('ailment-smokesnout')).toBe(true);
    expect(cureTellsItself('ailment-lockjaw')).toBe(false);
    expect(mawfoamLine('♠')).toContain('물렸어요');
    expect(mawfoamLine('♥')).toContain('물리지 않고');
    expect(aftermathTick(after('ailment-smokesnout', 'treatment-success'), { kind: 'modify-reputation' })).toContain('길드 명성이 4 올라요');
  });

  it('takes 3 Reputation for a broken beak whatever comes after, and a Day only from whoever stays (p.105)', () => {
    const failed = scopeAilmentAftermath(after('ailment-broken-beaks-and-thinning-fangs', 'treatment-failure'));
    expect(failed.inputFields.map(field => [field.id, field.required])).toEqual([[BEAKS_STAY_INPUT, true]]);
    expect(changes(failed)).toEqual([['modify-reputation', -3]]);
    const answer = (value: string) => changes(scopeAilmentAftermath({ ...failed, inputValues: { [BEAKS_STAY_INPUT]: value } }));
    expect(answer(BEAKS_STAY_OPTIONS[0])).toEqual([['modify-reputation', -3], ['modify-days', 1]]);
    expect(answer(BEAKS_STAY_OPTIONS[1])).toEqual([['modify-reputation', -3]]);
  });

  it('knows what can be done at the bedside, and what it takes (p.105, p.112)', () => {
    expect(BEDSIDE_HELP[bedsideHelpFor('ailment-smokesnout')!]).toMatchObject({ hours: 2, reputation: 4 });
    expect(BEDSIDE_HELP[bedsideHelpFor('ailment-broken-beaks-and-thinning-fangs')!]).toMatchObject({ hours: 0, reputation: 3 });
    expect(bedsideHelpFor('ailment-wake')).toBeUndefined();
  });

  it('asks for another Mawfoam cure once somebody was bitten (p.109)', () => {
    const cured = { id: 'p', name: '비버', species: '비버', status: 'cured', foragingPoints: 0, reagentsGathered: [], ailments: [], timers: [], conditions: [], treatmentHistory: [], journalEvents: [] };
    const bitten = bittenWhileCuring(cured as unknown as Parameters<typeof bittenWhileCuring>[0], 'cure', '커스타드')!;
    expect(bitten.status).toBe('active');
    expect(bitten.ailments[0]).toMatchObject({ ailmentId: MAWFOAM, status: 'active', specialState: { encounterPatientName: '커스타드', rewardMode: 'none' } });
    expect(bitten.timers[0].current).toBe(6);
    expect(isMawfoamBite(bitten.ailments[0].specialState)).toBe(true);
    expect(bittenWhileCuring(bitten, 'cure', '커스타드')!.ailments).toHaveLength(1);
  });
});

describe('Heart Attack (p.110: “Use the rules on page 40 to mark their Barrow on the Map”)', () => {
  it('always leaves the Barrow to be marked, without asking for a place by hand', () => {
    const draft = scopeAilmentAftermath(createManualEffectDraft(PRINTED_EFFECT_BY_OWNER.get('ailment-nervefright')!, 'treatment-failure', { continuation: 'none' }, 1));
    expect(draft.actionTemplates).toEqual([]);
    expect(draft.followUpRequirements).toEqual([expect.stringContaining('쉴 때 지도에 표시')]);
    expect(scopeAilmentAftermath(draft).followUpRequirements).toHaveLength(1);
  });
});
