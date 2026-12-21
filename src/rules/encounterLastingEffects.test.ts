import { describe, expect, it } from 'vitest';
import {
  ENCOUNTER_CONDITION_CODES as CODES,
  applyEncounterConditionsAfterForage,
  areToolForagingPointsSuppressed,
  clearEncounterConditionsAtSeasonStart,
  clearEncounterConditionsOnMove,
  consumeBaseCampSwap,
  consumeWholesaleBarter,
  encounterRarityAdjustment,
  endStormFront,
  isEncounterToolDisabled,
  storedEncounterCondition,
  stormFrontResult
} from './encounterConditionRuntime';
import { matchesPrintedItemFilter } from './encounterItemFilter';
import type { EngineInventoryItem } from './gameplay';

const stored = (code: string, place?: string) => storedEncounterCondition('any-encounter', code, place);

describe('lasting Encounter effects', () => {
  it('reads the Storm Front off every later Encounter suit until the rain falls', () => {
    const conditions = [stored(CODES.weatherReport)];
    expect(['♥', '♦', '♣', '♠'].map(suit => stormFrontResult(conditions, suit)))
      .toEqual(['quiet', 'thunder', 'downpour', 'downpour']);
    expect(stormFrontResult(endStormFront(conditions), '♠')).toBeNull();
    expect(stormFrontResult([], '♠')).toBeNull();
  });

  it('turns only the first 5 or 9 at Base Camp into the Monarch', () => {
    const conditions = [stored(CODES.baseCamp)];
    expect(consumeBaseCampSwap(conditions, 4)).toEqual({ active: false, conditions });
    const swapped = consumeBaseCampSwap(conditions, 9);
    expect(swapped).toEqual({ active: true, conditions: [] });
    expect(consumeBaseCampSwap(swapped.conditions, 5).active).toBe(false);
  });

  it('counts the cold down only while Foraging and charges two Days once', () => {
    let conditions = [stored(CODES.coldTimer, '6')];
    const days = Array.from({ length: 7 }, () => {
      const result = applyEncounterConditionsAfterForage(conditions, 'Forest');
      conditions = result.conditions;
      return result.coldDays;
    });
    expect(days).toEqual([0, 0, 0, 0, 0, 2, 0]);
    expect(conditions).toEqual([]);
  });

  it('snows the Parts in for that Patient only, once the Snow Timer has run out', () => {
    let conditions = [stored(CODES.snowTimer, 'patient-1:2')];
    expect(encounterRarityAdjustment(conditions, 'x', 'patient-1').snowedInTypes).toEqual([]);
    conditions = applyEncounterConditionsAfterForage(conditions, 'Forest').conditions;
    const settled = applyEncounterConditionsAfterForage(conditions, 'Forest');
    expect(settled.snowSettled).toBe(true);
    expect(encounterRarityAdjustment(settled.conditions, 'x', 'patient-1').snowedInTypes).toEqual(['PLANT', 'EARTH', 'ANIMAL']);
    expect(encounterRarityAdjustment(settled.conditions, 'x', 'patient-2').snowedInTypes).toEqual([]);
  });

  it('keeps rampant growth at its own Location until Winter, Moves included', () => {
    const conditions = [stored(CODES.rampantGrowth, 'reed-bank')];
    expect(encounterRarityAdjustment(conditions, 'reed-bank', null).all).toBe(3);
    expect(encounterRarityAdjustment(conditions, 'elsewhere', null).all).toBe(0);
    expect(clearEncounterConditionsOnMove(conditions)).toEqual(conditions);
    expect(clearEncounterConditionsAtSeasonStart(conditions, 'Autumn')).toEqual(conditions);
    expect(clearEncounterConditionsAtSeasonStart(conditions, 'Winter')).toEqual([]);
  });

  it('honours the wholesale price once, and only where it was offered', () => {
    const conditions = [stored(CODES.wholesaleTrade, 'old-oak')];
    expect(consumeWholesaleBarter(conditions, 'town').active).toBe(false);
    expect(consumeWholesaleBarter(conditions, 'old-oak')).toEqual({ active: true, conditions: [] });
  });

  it('holes the Coracle and dulls Tools only until the next Move', () => {
    const conditions = [stored(CODES.coracleDisabled), stored(CODES.noToolPoints)];
    expect(isEncounterToolDisabled(conditions, 'bark-coracle')).toBe(true);
    expect(isEncounterToolDisabled(conditions, 'crossbow')).toBe(false);
    expect(areToolForagingPointsSuppressed(conditions)).toBe(true);
    expect(clearEncounterConditionsOnMove(conditions)).toEqual([]);
  });
});

describe('what an Encounter may take or accept', () => {
  const item = (patch: Partial<EngineInventoryItem>): EngineInventoryItem => ({ id: 'i', name: 'x', type: 'tool', weight: 1, ...patch } as EngineInventoryItem);

  it('never takes teeth or paws', () => {
    expect(matchesPrintedItemFilter(item({ canonicalToolId: 'paws' }), undefined)).toBe(false);
    expect(matchesPrintedItemFilter(item({ canonicalToolId: 'crossbow' }), 'tool')).toBe(true);
  });

  it('matches one named Reagent for the Florist', () => {
    const filter = { reagentId: 'reagent-musk-scrapings' };
    expect(matchesPrintedItemFilter(item({ type: 'reagent', canonicalReagentId: 'reagent-musk-scrapings' }), filter)).toBe(true);
    expect(matchesPrintedItemFilter(item({ type: 'reagent', canonicalReagentId: 'reagent-nettles' }), filter)).toBe(false);
  });
});
