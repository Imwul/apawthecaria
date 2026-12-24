import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';
import { applyEncounterMoveSpeed } from './rules/encounterConditionRuntime';
import { CURRENT_SCHEMA_VERSION, migrateSavedRulesState } from './rules';
import { resolveWagonCapabilities } from './rules/mobilityEngine';
import {
  RACING_BETS_SNACK_NEXT_MOVE_CONDITION,
  applyRacingBetsSnackSpeed,
  consumeRacingBetsSnackSpeed
} from './racingBetsSpeedCondition';

describe('Racing Bets A Snack next-Move speed', () => {
  it('survives a save round-trip and gives preview and transaction the same +1', () => {
    const saved = [RACING_BETS_SNACK_NEXT_MOVE_CONDITION, 'unrelated-condition'];
    const reloaded = migrateSavedRulesState(JSON.parse(JSON.stringify({
      schemaVersion: CURRENT_SCHEMA_VERSION,
      manualConditions: saved
    }))).manualConditions as string[];

    expect(applyRacingBetsSnackSpeed(3, reloaded, 'move')).toBe(4);
    expect(applyRacingBetsSnackSpeed(3, reloaded, 'move')).toBe(4);
    expect(reloaded).toEqual(saved);
  });

  it('consumes the condition after that Move so it applies exactly once', () => {
    const before = [RACING_BETS_SNACK_NEXT_MOVE_CONDITION, 'unrelated-condition'];
    const after = consumeRacingBetsSnackSpeed(before, 'move');

    expect(before).toContain(RACING_BETS_SNACK_NEXT_MOVE_CONDITION);
    expect(after).toEqual(['unrelated-condition']);
    expect(applyRacingBetsSnackSpeed(3, after, 'move')).toBe(3);
  });

  it('does not spend the next-Move bonus on a Soar', () => {
    const conditions = [RACING_BETS_SNACK_NEXT_MOVE_CONDITION];
    expect(applyRacingBetsSnackSpeed(3, conditions, 'soar')).toBe(3);
    expect(consumeRacingBetsSnackSpeed(conditions, 'soar')).toBe(conditions);
  });

  it('does not apply or consume a forged look-alike condition', () => {
    const forged = ['manual:social-forest-summer-♣:Increase Speed by 10 for every Move.'];
    expect(applyRacingBetsSnackSpeed(3, forged, 'move')).toBe(3);
    expect(consumeRacingBetsSnackSpeed(forged, 'move')).toEqual(forged);
  });

  it('gives the page, the map and the Move one speed figure, which the bonus is part of', () => {
    const speedWith = (state: Record<string, unknown>, weight = 1) => appFunction<(s: unknown) => number>('moveSpeedOf', {
      getBagWeight: () => weight, getMaxCarry: () => 3, pendingRideOf: () => state.ride || null, canonicalToolsFromState: () => [],
      getTravelSpeed: () => 3, applyEncounterMoveSpeed, applyRacingBetsSnackSpeed
    })({ currentRegion: 'Forest', manualConditions: [], ...state });
    expect(speedWith({})).toBe(3);
    expect(speedWith({ manualConditions: [RACING_BETS_SNACK_NEXT_MOVE_CONDITION] })).toBe(4);
    expect(speedWith({ manualConditions: ['next-move-speed-double'] })).toBe(6);
    expect(speedWith({ nextMoveSpeedOverride: 5 })).toBe(5);
    expect(speedWith({ ride: { serviceId: 'hitch-a-ride' } })).toBe(5);
    // Too heavy beats everything else.
    expect(speedWith({ manualConditions: [RACING_BETS_SNACK_NEXT_MOVE_CONDITION] }, 4)).toBe(1);
    expect(partOf('roadRulesOf')).toContain('speed: moveSpeedOf(s)');
    expect(appSource).toMatch(/<CharacterSheet[^>]*?speed=\{moveSpeedOf\(state\)\}/);
    expect(partOf('executeCanonicalTravelMoveTransaction')).toContain('baseSpeed: rules.speed');
    expect(partOf('executeCanonicalTravelMoveTransaction')).toContain('consumeTravelConditions(');
  });

  it('counts the Wagon in the usual Speed, and leaves the weight of the Bags out of it', () => {
    const wagon = (expansionIds: string[]) => ({ commissioned: true, expansionIds, clayPotReagentId: null, clayPotMoves: 0 });
    const usual = (wagonState: unknown) => appFunction<(s: unknown) => number>('usualSpeedOf', {
      getTravelSpeed: appFunction('getTravelSpeed', { getMaxCarry: () => 3, resolveWagonCapabilities })
    })({ bio: { speed: 4 }, bag: [{ name: '돌', weight: 9 }], currentSeason: 'Spring', wagonState });
    expect(usual(null)).toBe(4);
    expect(usual(wagon([]))).toBe(5);
    expect(usual(wagon(['axel-springs']))).toBe(6);
    // Building one is told as a change of Speed, beside the change of Carry.
    expect(partOf('sceneSnapshotOf')).toContain('traits: { speed: usualSpeedOf(s), carry: getMaxCarry(s) }');
  });

  it('sets out once however often a place is pressed, and can be pressed again afterwards', async () => {
    vi.useFakeTimers();
    try {
      const lock = new Set<string>();
      let arrive = () => {};
      const move = vi.fn(() => new Promise<void>(resolve => { arrive = resolve; }));
      const setOut = appFunction<(plan: unknown) => Promise<void>>('setOut', {
        roadLock: lock, setRoadMessage: vi.fn(), openRoad: vi.fn(), executeCanonicalTravelMoveTransaction: move, state: {}, window: globalThis
      });
      const first = setOut({});
      await setOut({});
      arrive();
      await first;
      // A click that was already on its way when the page changed does nothing either.
      await setOut({});
      expect(move).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(300);
      expect(lock.size).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
