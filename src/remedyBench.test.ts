import { describe, expect, it } from 'vitest';
import {
  REAGENTS, getTreatmentAilmentDefinition, resolvePatient, resolveTreatment,
  type CanonicalToolState, type EngineInventoryItem, type RuleTag
} from './rules';
import { missingPartTools, missingRequirement, payReasons, planRemedy } from './remedyBench';

const parts = REAGENTS.flatMap(reagent => reagent.preparations.map(part => ({ reagent, part })));
const pick = (tag: RuleTag, value: number, not: string[] = []): EngineInventoryItem => {
  const found = parts.find(({ part }) => part.tags.some(row => row.tag === tag && row.value === value) && !part.tags.some(row => row.tag !== tag && ['POISON', 'BREATH'].includes(row.tag))
    && !not.includes(part.id))!;
  return {
    id: found.part.id, name: found.reagent.canonicalName, type: 'reagent', weight: found.part.weight, quantity: 1,
    canonicalReagentId: found.reagent.id, preparationId: found.part.id, usesRemaining: found.part.uses
  };
};
const tool = (toolId: string, more: Partial<CanonicalToolState> = {}): CanonicalToolState =>
  ({ instanceId: `my-${toolId}`, toolId, upgradeId: null, broken: false, consumed: false, ...more }) as CanonicalToolState;
const asItem = (row: CanonicalToolState): EngineInventoryItem => ({ id: row.instanceId, name: row.toolId, type: 'tool', weight: 0, canonicalToolId: row.toolId });
const everyTool = [...new Set(parts.flatMap(row => row.part.requiredTools))].filter(id => id !== 'none').map(id => tool(id));

const bench = (ailmentId: string, items: EngineInventoryItem[], tools: CanonicalToolState[], more: Partial<Parameters<typeof planRemedy>[0]> = {}) => {
  const patient = resolvePatient({ id: 'p', name: '환자', species: '들쥐', ailmentIds: [ailmentId] }).value!;
  return {
    patient, ailmentInstanceId: patient.ailments[0].id, inventory: [...items, ...tools.map(asItem)], tools, overrides: [],
    requirement: getTreatmentAilmentDefinition(ailmentId)!.requirements, partIds: items.map(item => item.id),
    comb: false, purify: false, purifyEligible: false, ...more
  };
};
describe('the bench', () => {
  it('takes the Tools a Part needs out of the Bag by itself', () => {
    const joy = pick('JOY', 1);
    const away = pick('ELSEWHERE', 1);
    const needed = [...new Set([joy, away].flatMap(item => parts.find(row => row.part.id === item.preparationId)!.part.requiredTools))].filter(id => id !== 'none');
    const plan = planRemedy(bench('ailment-fond-farewell', [joy, away], everyTool));
    expect(plan.ready).toBe(true);
    expect([...plan.toolIds].sort()).toEqual(needed.map(id => `my-${id}`).sort());
    const boiled = parts.find(row => row.part.requiredTools.some(id => id !== 'none') && row.part.tags.some(tag => tag.tag === 'JOY'))!;
    const item: EngineInventoryItem = { ...joy, canonicalReagentId: boiled.reagent.id, preparationId: boiled.part.id };
    expect(missingPartTools(item, [])).toEqual(boiled.part.requiredTools.filter(id => id !== 'none'));
    const broken = everyTool.map(row => ({ ...row, broken: true }));
    expect(planRemedy(bench('ailment-fond-farewell', [item, away], broken)).ready).toBe(false);
  });

  it('says exactly what is still missing', () => {
    const plan = planRemedy(bench('ailment-fond-farewell', [pick('JOY', 1)], everyTool));
    expect(plan.ready).toBe(false);
    expect(plan.missing).toBe('[ELSEWHERE 1]');
    expect(missingRequirement({ kind: 'allOf', requirements: [{ kind: 'tag', tag: 'PAIN', threshold: 1 }, { kind: 'tag', tag: 'SCALE', threshold: 2 }] }, { PAIN: 1 })).toBe('[SCALE 2]');
    expect(missingRequirement({ kind: 'alternatives', alternatives: [{ kind: 'tag', tag: 'PAIN', threshold: 1 }, { kind: 'tag', tag: 'SCALE', threshold: 2 }] }, {})).toBe('([PAIN 1] 또는 [SCALE 2])');
  });

  it.each([
    ['one Tag', [['POISON', 2], ['BREATH', 1], ['BREATH', 1]]],
    ['every Tag that needs it', [['POISON', 1], ['BREATH', 1], ['POISON', 1], ['BREATH', 1]]]
  ] as Array<[string, Array<[RuleTag, number]>]>)('joins weaker Parts of %s only with an Alembic, and the cure accepts it', (_name, wanted) => {
    const items: EngineInventoryItem[] = [];
    for (const [tag, value] of wanted) items.push(pick(tag, value, items.map(item => item.id)));
    const without = everyTool.filter(row => row.toolId !== 'glass-alembic');
    expect(planRemedy(bench('ailment-stingshock', items, without)).ready).toBe(false);
    const input = bench('ailment-stingshock', items, [...without, tool('glass-alembic')]);
    const plan = planRemedy(input);
    expect(plan.ready).toBe(true);
    expect(plan.catalyse).toHaveLength(wanted.length - 2);
    const cured = resolveTreatment({
      mode: 'treat', transactionId: 't', ailmentInstanceId: input.ailmentInstanceId, selectedItemIds: [...input.partIds], selectedToolIds: plan.toolIds,
      catalyse: plan.catalyse, journalText: '',
      state: { inventory: [...input.inventory], tools: [...input.tools], patient: input.patient, reputation: 0, trinkets: 0, journalEvents: [], appliedTransactionIds: [] }
    });
    expect(cured.value?.nextState.patient.status, cured.messages.join()).toBe('cured');
  });

  it('gives the reasons for the pay only when they add up to it', () => {
    expect(payReasons({ severity: '중간', severityValue: 2, fair: 3, foul: 0, bonus: 0, paid: 3 })).toBe('중간 질환 2, [FAIR 3] 덕에 +1');
    expect(payReasons({ severity: '가벼운', severityValue: 1, fair: 0, foul: 4, bonus: 0, paid: 0 })).toBe('');
  });
});
