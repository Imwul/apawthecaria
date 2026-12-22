import { describe, expect, it } from 'vitest';
import { bagPotency } from './neededEffects';
import { REAGENTS } from './rules/data/reagents';
import type { EngineInventoryItem } from './rules/gameplay';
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
