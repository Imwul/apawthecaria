import { describe, expect, it } from 'vitest';
import { ailmentRequirementText } from './ailmentPresentation';
import { appFunction } from './appFunctionTestkit';
import { bagPotency } from './neededEffects';
import { REAGENTS } from './rules/data/reagents';
import type { EngineInventoryItem } from './rules/gameplay';
import { getTreatmentAilmentDefinition } from './rules/treatableAilments';
import { applyAilmentTagOverrides } from './rules/treatmentEngine';
import type { RuleTag } from './rules/types';

const parts = REAGENTS.flatMap(reagent => reagent.preparations.map(part => ({ reagent, part })));
const carrying = (tag: RuleTag) => parts.filter(row => row.part.tags.some(entry => entry.tag === tag));
const item = ({ reagent, part }: (typeof parts)[number], id: number) => ({
  id: String(id), name: reagent.canonicalName, type: 'reagent', weight: part.weight, quantity: 1,
  canonicalReagentId: reagent.id, preparationId: part.id
}) as unknown as EngineInventoryItem;
const valueOf = (row: (typeof parts)[number], tag: RuleTag) => row.part.tags.find(entry => entry.tag === tag)!.value;

describe('what the bag offers toward a prescription', () => {
  it('takes the strongest Part for a remedy tag instead of adding them up', () => {
    const rows = carrying('SLEEP').slice(0, 4);
    expect(rows.length).toBeGreaterThan(1);
    expect(bagPotency('SLEEP', rows.map(item))).toBe(Math.max(...rows.map(row => valueOf(row, 'SLEEP'))));
  });

  it('adds FAIR together, and answers 0 for an empty bag', () => {
    const rows = carrying('FAIR').slice(0, 3);
    expect(bagPotency('FAIR', rows.map(item))).toBe(rows.reduce((sum, row) => sum + valueOf(row, 'FAIR'), 0));
    expect(bagPotency('SLEEP', [])).toBe(0);
  });
});

describe('the prescription kept in sight', () => {
  const effectiveTreatmentRequirement = appFunction('effectiveTreatmentRequirement', { applyAilmentTagOverrides });
  type Thresholds = (requirement: unknown) => unknown[];
  const requirementTagThresholds: Thresholds = appFunction<Thresholds>('requirementTagThresholds', { requirementTagThresholds: (requirement: unknown) => requirementTagThresholds(requirement) });
  const recipes = (ailments: object[], more: object = {}) => appFunction<(s: object) => Array<{ recipe: string }>>('neededEffectsFor', {
    toEngineInventory: () => [], getTreatmentAilmentDefinition, ailmentRequirementText, bagPotency,
    effectiveTreatmentRequirement, requirementTagThresholds
  })({ activePatientId: 'now', bag: [], ailmentTagOverrides: [], patients: [
    { id: 'before', ailments: [{ id: 'x', ailmentId: 'ailment-firstfever', status: 'active' }] },
    { id: 'now', ailments: ailments.map((row, index) => ({ id: String(index), status: 'active', timerIds: [], ...row })) }
  ], ...more }).map(row => row.recipe);

  it('reads the Patient in care, every active Ailment and no cured one', () => {
    expect(recipes([{ ailmentId: 'ailment-monthly-chore' }, { ailmentId: 'ailment-crestfallen', status: 'cured' }])).toEqual(['SCALE 2 + PAIN 1']);
    expect(recipes([{ ailmentId: 'ailment-monthly-chore' }, { ailmentId: 'ailment-crestfallen' }])).toHaveLength(2);
  });

  it('shows replaced and added tags instead of the printed ones', () => {
    expect(recipes([{ ailmentId: 'ailment-monthly-chore', specialState: { additionalRequirements: [{ tag: 'WOUND', threshold: 3 }], poisonRequirement: 2 } }],
      { ailmentTagOverrides: [{ ailmentId: 'ailment-monthly-chore', originalTag: 'SCALE', replacementTag: 'HIDE' }] })).toEqual(['HIDE 2 + PAIN 1 + WOUND 3 + POISON 2']);
  });

  it('keeps alternative recipes whole and reads remedies asked for by an Encounter', () => {
    expect(recipes([{ ailmentId: 'ailment-crestfallen' }])[0]).toContain(' 또는 ');
    expect(recipes([{ ailmentId: 'encounter-remedy-sick-tadpoles', requirementSnapshot: 'STALE 9' }])).toEqual(['TEMPERATURE 2 + INFECTION 1']);
  });
});
