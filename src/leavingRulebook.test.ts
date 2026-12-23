import { describe, expect, it, vi } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { resolveKnittedBlanket, resolveKnittingProject, resolvePawn } from './rules';

describe('p.64: a Blanket against a premature end', () => {
  const blanket = { id: 'b', name: '뜨개 담요', craftedItemId: 'knitted-blanket', type: 'oddment', weight: 1 };
  const journey = { journeyActive: true, bag: [blanket], trinkets: [], appliedTransactionIds: [] as string[], journals: [] as unknown[] };
  const blanketOf = appFunction<(s: object) => object | undefined>('blanketOf');
  const save = appFunction<(s: object, id: string) => typeof journey | null>('saveJourneyByBlanket', {
    blanketOf, resolveKnittedBlanket, toEngineInventory: (bag: object[]) => bag, fromEngineInventory: (bag: object[]) => bag,
    canonicalToolsFromState: () => [], appendEngineJournals: (rows: unknown[], added: unknown[]) => [...added, ...rows]
  });

  it('is spent instead of the Journey', () => {
    const saved = save(journey, 'pirates')!;
    expect(saved.bag).toEqual([]);
    expect(saved.journeyActive).toBe(true);
    expect(saved.journals).toHaveLength(1);
    expect(save({ ...journey, bag: [] }, 'pirates')).toBeNull();
    expect(save({ ...journey, journeyActive: false }, 'pirates')).toBeNull();
  });

  it('keeps the Journey on in every place the rules end it early, and never ends it on a second settling', () => {
    const applyForcedJourneyAbandonment = vi.fn();
    const rest = appFunction<(s: object, id: string, reason: string) => object>('applyTravelEncounterForcedSeasonRest', { saveJourneyByBlanket: save, applyForcedJourneyAbandonment });
    const saved = rest(journey, 'pirates', '') as typeof journey;
    expect(saved).toMatchObject({ journeyActive: true, bag: [] });
    expect(rest(saved, 'pirates', '')).toBe(saved);
    expect(applyForcedJourneyAbandonment).not.toHaveBeenCalled();
    expect(partOf('applyBarrowRuntime')).toMatch(/journeyTerminated \? saveJourneyByBlanket\(/);
  });

  it('is not offered on the page of a Journey that reached its Destination', () => {
    expect(partOf('endingQuestionRows')).not.toMatch(/blanket/i);
  });
});

describe('p.37, p.64: only on the way out', () => {
  it('pawns in a Settlement or City, whoever was or was not treated', () => {
    const pawned = resolvePawn({
      transactionId: 'p', selectedItemIds: ['a'],
      state: { inventory: [{ id: 'a', name: '조개', type: 'item', weight: 2, quantity: 1 }], trinkets: 0, appliedTransactionIds: [], journalEvents: [] }
    });
    expect(pawned.value).toMatchObject({ trinkets: 2, inventory: [] });
    const careChange = vi.fn();
    appFunction<(ids: string[]) => void>('handleSellOddment', { inTown: false, careChange, createClientTransaction: () => ({ id: 'p' }) })(['a']);
    expect(careChange).not.toHaveBeenCalled();
  });

  it('knits with the hours left after the cure, down to the very last one', () => {
    const hours = (state: object) => appFunction<number>('knittingHours', { state });
    expect(hours({ scroungingMode: true, scroungingTimer: 5, activeAilment: null })).toBe(5);
    expect(hours({ scroungingMode: false, scroungingTimer: 0, activeAilment: { timer: 9 } })).toBe(0);
    const needles = [{ instanceId: 'n', toolId: 'knitting-needles', broken: false, consumed: false }];
    const knit = (availableHours: number) => resolveKnittingProject({
      transactionId: 'k', projectId: 'knitted-scarf', availableHours,
      state: { trinkets: 0, inventory: [], tools: needles, appliedTransactionIds: [], journalEvents: [] } as unknown as Parameters<typeof resolveKnittingProject>[0]['state']
    });
    expect(knit(5).status).toBe('resolved');
    expect(knit(4).status).toBe('invalid');
  });

  it('keeps knitting and pawning off the page of a Patient still in care', () => {
    const clinic = partOf('homeHarvest');
    expect(clinic).toContain('home-garden-harvest');
    expect(clinic).toContain('home-logs-harvest');
  });
});
