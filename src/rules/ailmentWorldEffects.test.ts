import { describe, expect, it } from 'vitest';
import {
  collectPawRotGratefulTrinkets,
  AILMENT_WORLD_INPUTS,
  AILMENT_WORLD_OWNERS,
  TROWEL_POTENCY_OPTIONS,
  SOURED_DOUGH_CONDITION,
  advanceAilmentWorldConditionsForSeason,
  ailmentWorldCondition,
  consumeTickbittenReturnPair,
  describeAilmentWorldConditions,
  hasTickbittenReturnPair,
  isAirTaxiGone,
  isBarterSocialBanned,
  isBeeHiveUnavailableAt,
  isLocationRemoved,
  isPlantInsectForageBanned,
  isSettlementQuarantined,
  nearestSettlementId,
  nearestSettlementIds,
  resolveAilmentWorldEffect,
  titanRarityAilmentModifier,
  type AilmentWorldGraph
} from './ailmentWorldEffects';
import { PRINTED_EFFECT_BY_OWNER } from './printedEffects';
import { createManualEffectDraft, drawTrinketInspiration } from './almanackEngine';
import { scopeManualEffectDraftForEncounterChoice, setManualEffectInput } from '../manualEffectDraftState';

// wild-a — wild-b — town — wild-c — city
const graph: AilmentWorldGraph = {
  'wild-a': { neighbors: ['wild-b'], kind: 'wild', label: '숲 위치 1' },
  'wild-b': { neighbors: ['wild-a', 'town'], kind: 'wild', label: '숲 위치 2' },
  town: { neighbors: ['wild-b', 'wild-c'], kind: 'settlement', label: 'Town' },
  'wild-c': { neighbors: ['town', 'city'], kind: 'wild', label: '숲 위치 3' },
  city: { neighbors: ['wild-c'], kind: 'city', label: 'City' }
};

const resolve = (ownerId: string, trigger: string, extra: Partial<Parameters<typeof resolveAilmentWorldEffect>[0]> = {}) =>
  resolveAilmentWorldEffect({
    ownerId,
    trigger,
    season: 'Spring',
    currentLocationId: 'wild-a',
    graph,
    targets: {},
    inputValues: {},
    ...extra
  });

describe('ailment world effects', () => {
  it('finds the nearest Settlement, counting the current one', () => {
    expect(nearestSettlementId(graph, 'wild-a')).toBe('town');
    expect(nearestSettlementId(graph, 'town')).toBe('town');
    expect(nearestSettlementId(graph, 'wild-c')).toBe('city');
  });

  it('Snail Ails quarantines the nearest Settlement until the next Season begins', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.snailAils, 'treatment-failure');
    expect(outcome?.conditions).toEqual([ailmentWorldCondition.snailQuarantine('town')]);
    expect(isSettlementQuarantined(outcome!.conditions, 'town')).toBe(true);
    const nextSeason = advanceAilmentWorldConditionsForSeason(outcome!.conditions);
    expect(isSettlementQuarantined(nextSeason, 'town')).toBe(false);
  });

  it('respects a Settlement the player chose instead of the default', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.snailAils, 'treatment-failure', {
      targets: { [AILMENT_WORLD_INPUTS.settlement]: 'city' }
    });
    expect(isSettlementQuarantined(outcome!.conditions, 'city')).toBe(true);
    expect(isSettlementQuarantined(outcome!.conditions, 'town')).toBe(false);
  });

  it('Groundhog bans Barter here and at the nearest Settlement in warm Seasons for two Season changes', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.groundhog, 'treatment-failure', { season: 'Summer' });
    expect(isBarterSocialBanned(outcome!.conditions, 'wild-a')).toBe(true);
    expect(isBarterSocialBanned(outcome!.conditions, 'town')).toBe(true);
    const once = advanceAilmentWorldConditionsForSeason(outcome!.conditions);
    expect(isBarterSocialBanned(once, 'town')).toBe(true);
    const twice = advanceAilmentWorldConditionsForSeason(once);
    expect(isBarterSocialBanned(twice, 'town')).toBe(false);
  });

  it('Groundhog bans Plant/Insect Foraging within 2 Paths in cold Seasons', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.groundhog, 'treatment-failure', { season: 'Winter' });
    expect(isPlantInsectForageBanned(outcome!.conditions, 'wild-a', graph)).toBe(true);
    expect(isPlantInsectForageBanned(outcome!.conditions, 'town', graph)).toBe(true);
    expect(isPlantInsectForageBanned(outcome!.conditions, 'wild-c', graph)).toBe(false);
  });

  it('Stingshock closes Bee and Hive Reagents at that Location permanently', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.stingshock, 'treatment-failure');
    expect(isBeeHiveUnavailableAt(outcome!.conditions, 'wild-a')).toBe(true);
    const aged = advanceAilmentWorldConditionsForSeason(advanceAilmentWorldConditionsForSeason(outcome!.conditions));
    expect(isBeeHiveUnavailableAt(aged, 'wild-a')).toBe(true);
  });

  it('Titan Touched failure raises Titan Rarity until the end of next Season', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.titanTouched, 'treatment-failure');
    expect(titanRarityAilmentModifier(outcome!.conditions)).toBe(1);
    const aged = advanceAilmentWorldConditionsForSeason(advanceAilmentWorldConditionsForSeason(outcome!.conditions));
    expect(titanRarityAilmentModifier(aged)).toBe(0);
  });

  it('Titan Touched success converts a Location to a Ruin and links two Paths', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.titanTouched, 'treatment-success', {
      targets: {
        [AILMENT_WORLD_INPUTS.ruin]: 'wild-b',
        [AILMENT_WORLD_INPUTS.ruinLinkA]: 'wild-c',
        [AILMENT_WORLD_INPUTS.ruinLinkB]: 'city'
      }
    });
    expect(outcome?.ruinLocationId).toBe('wild-b');
    expect(outcome?.paths).toEqual([{ from: 'wild-b', to: 'wild-c' }, { from: 'wild-b', to: 'city' }]);
  });

  it('Trowel Troubles adds a Path only after a Potency 3 Remedy', () => {
    const without = resolve(AILMENT_WORLD_OWNERS.trowelTrouble, 'treatment-success', {
      targets: { [AILMENT_WORLD_INPUTS.pathEnd]: 'city' },
      inputValues: { [AILMENT_WORLD_INPUTS.potency]: TROWEL_POTENCY_OPTIONS[1] }
    });
    expect(without).toBeNull();
    const withPotency = resolve(AILMENT_WORLD_OWNERS.trowelTrouble, 'treatment-success', {
      targets: { [AILMENT_WORLD_INPUTS.pathEnd]: 'city' },
      inputValues: { [AILMENT_WORLD_INPUTS.potency]: TROWEL_POTENCY_OPTIONS[0] }
    });
    expect(withPotency?.paths).toEqual([{ from: 'wild-a', to: 'city' }]);
  });

  it('Tickbitten marks the nearest Settlement once for a return pair', () => {
    const outcome = resolve(AILMENT_WORLD_OWNERS.tickbitten, 'treatment-failure');
    expect(hasTickbittenReturnPair(outcome!.conditions, 'town')).toBe(true);
    expect(hasTickbittenReturnPair(consumeTickbittenReturnPair(outcome!.conditions, 'town'), 'town')).toBe(false);
  });

  it('Wingbreak and Soured Dough reuse the engine-consumed conditions', () => {
    expect(resolve(AILMENT_WORLD_OWNERS.wingbreak, 'treatment-failure')?.conditions).toEqual(['wingbreak:barter-rarity-plus-2:Spring']);
    expect(resolve(AILMENT_WORLD_OWNERS.souredDough, 'treatment-failure', { noSiblingCured: true })?.conditions).toEqual([SOURED_DOUGH_CONDITION]);
    expect(resolve(AILMENT_WORLD_OWNERS.souredDough, 'treatment-failure', { noSiblingCured: false })).toBeNull();
  });

  it('describes active effects in Korean', () => {
    const lines = describeAilmentWorldConditions([
      ailmentWorldCondition.snailQuarantine('town'),
      ailmentWorldCondition.titanRarityPlusOne()
    ], id => graph[id]?.label || id);
    expect(lines).toEqual([
      'Town은(는) 격리 중이에요. 이번 계절이 끝날 때까지 들를 수 없어요.',
      '보물 열풍이 불어, 다음 계절이 끝날 때까지 모든 티탄 영약재의 희귀도가 1 높아요.'
    ]);
    // A dearer trade and an unpaid Remedy last as well, though the map does not show them.
    expect(describeAilmentWorldConditions([ailmentWorldCondition.wingbreak('Spring'), ailmentWorldCondition.souredDough()], id => id)).toEqual([
      '이번 계절이 끝날 때까지 물물교환할 때 모든 희귀도가 2 높아요.', '다음 치료제로는 장신구를 받지 못해요.'
    ]);
  });

  it('finds every Settlement that is equally near', () => {
    const road = { here: { neighbors: ['a', 'b', 'wild'] }, a: { neighbors: ['here'], kind: 'settlement' }, b: { neighbors: ['here'], kind: 'city' }, wild: { neighbors: ['here', 'c'], kind: 'wild' }, c: { neighbors: ['wild'], kind: 'settlement' } };
    expect(nearestSettlementIds(road, 'here')).toEqual(['a', 'b']);
    expect(nearestSettlementIds(road, 'c')).toEqual(['c']);
    expect(nearestSettlementId(road, 'here')).toBe('a');
  });
});

describe('p.110 Paw Rot grateful patient', () => {
  it('pays one Trinket the next time a Move comes through, then retires the token', () => {
    const token = ailmentWorldCondition.pawRotGratefulTrinket('spoutneck');
    const elsewhere = collectPawRotGratefulTrinkets([token, 'other'], ['obridge', 'loc_187']);
    expect(elsewhere).toEqual({ conditions: [token, 'other'], trinkets: 0, locationIds: [] });
    const through = collectPawRotGratefulTrinkets([token, 'other'], ['loc_187', 'spoutneck', 'loc_211']);
    expect(through).toEqual({ conditions: ['other'], trinkets: 1, locationIds: ['spoutneck'] });
    expect(describeAilmentWorldConditions([token], id => id)[0]).toContain('장신구 1개');
  });
});

describe('ailment world manual drafts', () => {
  const draftFor = (ownerId: string, trigger: 'treatment-success' | 'treatment-failure') => {
    const effect = PRINTED_EFFECT_BY_OWNER.get(ownerId)!;
    return scopeManualEffectDraftForEncounterChoice(createManualEffectDraft(effect, trigger, { locationId: 'wild-a' }, 1));
  };

  it('replaces free-text condition records with typed inputs', () => {
    const snail = draftFor(AILMENT_WORLD_OWNERS.snailAils, 'treatment-failure');
    expect(snail.actionTemplates).toEqual([]);
    expect(snail.inputFields.map(field => field.id)).toContain(AILMENT_WORLD_INPUTS.settlement);
    expect(snail.canonicalActions[0]).toContain('다음 계절');
  });

  it('asks for the new Path only after Potency 3 is confirmed', () => {
    const trowel = draftFor(AILMENT_WORLD_OWNERS.trowelTrouble, 'treatment-success');
    expect(trowel.inputFields.map(field => field.id)).not.toContain(AILMENT_WORLD_INPUTS.pathEnd);
    const confirmed = setManualEffectInput(AILMENT_WORLD_INPUTS.potency, TROWEL_POTENCY_OPTIONS[0], 2)(trowel);
    expect(confirmed.inputFields.find(field => field.id === AILMENT_WORLD_INPUTS.pathEnd)?.required).toBe(true);
  });

  it('is stable when scoped again', () => {
    const titan = draftFor(AILMENT_WORLD_OWNERS.titanTouched, 'treatment-success');
    expect(scopeManualEffectDraftForEncounterChoice(titan)).toBe(titan);
  });
});


describe('p.56 trinket inspiration', () => {
  it('reads Object, Material and Origin from three cards', () => {
    const inspiration = drawTrinketInspiration([
      { suit: '♥', value: 1 },
      { suit: '♠', value: 8 },
      { suit: '♦', value: 5 }
    ]);
    expect(inspiration.object).toBe('Implement or Gadget');
    expect(inspiration.material).toBe('Flint');
    expect(inspiration.origin).toBe('Handmade by owner');
    expect(inspiration.text).toBe('부싯돌로 만든 도구나 장치 · 주인이 손수 만듦');
  });

  it('keeps row 6 split as printed and treats Monarchs as M', () => {
    const inspiration = drawTrinketInspiration([
      { suit: '♣', value: 6 },
      { suit: '♣', value: 6 },
      { suit: '♣', value: 13 }
    ]);
    expect(inspiration.object).toBe('Toy / Entertainment');
    expect(inspiration.material).toBe('Animal / Repurposed');
    expect(inspiration.origin).toBe('A friend’s (they went Elsewhere)');
    expect(inspiration.text.startsWith('동물 재료·재활용품으로 만든 장난감·놀잇감')).toBe(true);
  });
});

describe('what a lost Patient takes off the map for good (p.108, p.109)', () => {
  const ruins: AilmentWorldGraph = {
    ...graph,
    'wild-a': { ...graph['wild-a'], neighbors: ['wild-b', 'far-ruin-road'] },
    'far-ruin-road': { neighbors: ['wild-a', 'far-ruin'], kind: 'wild', label: '숲 위치 4' },
    'far-ruin': { neighbors: ['far-ruin-road'], kind: 'ruin', label: '티탄 유적 2' },
    'wild-b': { ...graph['wild-b'], neighbors: ['wild-a', 'town', 'near-ruin'] },
    'near-ruin': { neighbors: ['wild-b'], kind: 'ruin', label: '티탄 유적 1' }
  };
  it('Mawfoam removes the Location the Patient was lost in', () => {
    const { conditions } = resolve('ailment-mawfoam', 'treatment-failure');
    expect(isLocationRemoved(conditions, 'wild-a')).toBe(true);
    expect(isLocationRemoved(conditions, 'wild-b')).toBe(false);
  });
  it('Lockjaw removes the nearest Titan Ruin, and the next one after that', () => {
    const first = resolve('ailment-lockjaw', 'treatment-failure', { graph: ruins, currentLocationId: 'wild-b' });
    expect(isLocationRemoved(first.conditions, 'near-ruin')).toBe(true);
    const second = resolve('ailment-lockjaw', 'treatment-failure', { graph: ruins, currentLocationId: 'wild-b', conditions: first.conditions });
    expect(isLocationRemoved(second.conditions, 'far-ruin')).toBe(true);
  });
  it('Long Drop grounds the Air Taxi, and none of it wears off with the seasons', () => {
    const conditions = [...resolve('ailment-long-drop', 'treatment-failure').conditions, ...resolve('ailment-mawfoam', 'treatment-failure').conditions];
    let later = conditions;
    for (let season = 0; season < 6; season += 1) later = advanceAilmentWorldConditionsForSeason(later);
    expect(isAirTaxiGone(later)).toBe(true);
    expect(isLocationRemoved(later, 'wild-a')).toBe(true);
    expect(describeAilmentWorldConditions(later, () => '숲 위치 1').join(' ')).toMatch(/숲 위치 1.*사라졌어요/);
  });
});
