import { describe, expect, it } from 'vitest';
import { PRINTED_EFFECT_BY_OWNER, createManualEffectDraft } from './rules';
import type { ManualEffectDraft } from './rules/almanackEngine';
import { CHORE_HELP_INPUT, CHORE_HELP_OPTIONS, aftermathTick, cureTellsItself, mawfoamLine, scopeAilmentAftermath } from './ailmentAftermath';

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
    expect(cureTellsItself('ailment-smokesnout')).toBe(false);
    expect(mawfoamLine('♠')).toContain('물렸어요');
    expect(mawfoamLine('♥')).toContain('물리지 않고');
    expect(aftermathTick(after('ailment-smokesnout', 'treatment-success'), { kind: 'modify-reputation' })).toContain('길드 명성이 4 올라요');
  });
});
