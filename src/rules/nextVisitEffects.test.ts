import { describe, expect, it } from 'vitest';
import { appFunction } from '../appFunctionTestkit';
import {
  AILMENT_WORLD_OWNERS,
  ailmentWorldCondition,
  consumeNextVisit,
  describeAilmentWorldConditions,
  isRegionalServiceGone,
  leavePlace,
  nextVisitAt,
  resolveAilmentWorldEffect,
  thickbloodDiscount,
  type AilmentWorldResolutionInput
} from './ailmentWorldEffects';
import { encounterForagingPointMultiplier } from './encounterConditionRuntime';
import { resolvePatientCards } from './patientEngine';
import type { GuildServiceId } from './data/services';
import { resolveGuildService, type ServiceRuntimeState } from './serviceEngine';

const graph = {
  wood: { neighbors: ['town'], kind: 'wild', label: '숲길' },
  town: { neighbors: ['wood', 'city'], kind: 'settlement', label: '마을' },
  city: { neighbors: ['town'], kind: 'city', label: '도시' }
};
const failed = (ownerId: string, more: Partial<AilmentWorldResolutionInput> = {}) => resolveAilmentWorldEffect({
  ownerId, trigger: 'treatment-failure', season: 'Spring', currentLocationId: 'wood', graph, targets: {}, inputValues: {}, conditions: [], ...more
});

describe('what waits for the next visit', () => {
  it('lets only Paw Rot be treated the next time, not during the same stay (p.110)', () => {
    const conditions = failed(AILMENT_WORLD_OWNERS.pawRot)!.conditions;
    expect(nextVisitAt(conditions, 'wood')).toBeNull();
    const left = leavePlace(conditions, 'wood');
    expect(nextVisitAt(left, 'wood')).toEqual({ kind: 'paw-rot-only', ailmentId: 'ailment-paw-rot', copies: 1 });
    expect(nextVisitAt(left, 'town')).toBeNull();
    // Everyone met during that visit has it, and then the visit is over.
    expect(consumeNextVisit(left, 'wood')).toEqual(left);
    expect(leavePlace(left, 'wood')).toEqual([]);
  });

  it('brings an Intermediate Ailment to the marked Settlement for Woeful Waters, which the book never prints (p.113)', () => {
    const away = failed(AILMENT_WORLD_OWNERS.theRuns)!.conditions;
    // Somewhere else is reached by travelling, so nothing has to be left first.
    expect(nextVisitAt(away, 'town')).toEqual({ kind: 'woeful-waters', severity: 'intermediate', copies: 1 });
    const here = failed(AILMENT_WORLD_OWNERS.theRuns, { currentLocationId: 'town' })!.conditions;
    expect(nextVisitAt(here, 'town')).toBeNull();
    expect(nextVisitAt(leavePlace(here, 'town'), 'town')?.kind).toBe('woeful-waters');
  });

  it('keeps the two ticks for the next visit as well (p.113)', () => {
    const here = failed(AILMENT_WORLD_OWNERS.tickbitten, { currentLocationId: 'town' })!.conditions;
    expect(nextVisitAt(here, 'town')).toBeNull();
    // Saved before this was told apart: already waiting.
    expect(nextVisitAt([ailmentWorldCondition.tickbittenReturnPair('town')], 'town')).toEqual({ kind: 'tickbitten-return-pair', ailmentId: 'ailment-tickbitten-twice-shy', copies: 2 });
  });

  it('settles one waiting visit at a time', () => {
    const all = [ailmentWorldCondition.tickbittenReturnPair('town'), ailmentWorldCondition.woefulWaters('town'), ailmentWorldCondition.pawRotOnly('town')];
    expect(nextVisitAt(all, 'town')?.kind).toBe('paw-rot-only');
    const later = leavePlace(all, 'town');
    expect(nextVisitAt(later, 'town')?.kind).toBe('tickbitten-return-pair');
    expect(nextVisitAt(consumeNextVisit(later, 'town'), 'town')?.kind).toBe('woeful-waters');
  });

  it('draws the Woeful Waters patient from the Intermediate table whatever the Guild thinks', () => {
    const patient = resolvePatientCards({
      transactionId: 't', patientName: '보리', species: '고슴도치', personalityCard: { value: 1 }, personalityChoice: 0, descriptorCard: { value: 2 },
      severityCard: { value: 5, suit: '♠' }, ailmentCard: { value: 5 }, fixedSeverity: 'intermediate', reputation: 0
    }).value!;
    expect(patient.patient.ailments.every(row => row.severity === 'intermediate')).toBe(true);
    expect(patient).toMatchObject({ appliedSeverity: 'intermediate', severityCappedByReputation: false });
  });
});

describe('what is gone or cheaper for good', () => {
  it('takes the regional Service from a Settlement and from nowhere else (p.108)', () => {
    const conditions = failed(AILMENT_WORLD_OWNERS.herbivorous, { currentLocationId: 'town' })!.conditions;
    expect(isRegionalServiceGone(conditions, 'town')).toBe(true);
    expect(isRegionalServiceGone(conditions, 'city')).toBe(false);
    expect(failed(AILMENT_WORLD_OWNERS.herbivorous)).toBeNull();
    expect(failed(AILMENT_WORLD_OWNERS.herbivorous, { currentLocationId: 'city' })).toBeNull();
  });

  it('makes Thickblood Services 1 cheaper each time (p.108)', () => {
    const once = failed(AILMENT_WORLD_OWNERS.hunted)!.conditions;
    const twice = [...once, ...failed(AILMENT_WORLD_OWNERS.hunted, { conditions: once })!.conditions];
    expect([thickbloodDiscount([]), thickbloodDiscount(once), thickbloodDiscount([...new Set(twice)])]).toEqual([0, 1, 2]);
    expect(describeAilmentWorldConditions(twice, id => id)).toEqual(['큰짐승에게 복수를 맹세한 이가 있어, 위협 제거(Scare Tactics) 값이 영영 2 싸졌어요.']);
  });

  it('charges the cheaper price for Scare Tactics alone', () => {
    const state = {
      currentLocationId: 'odoak', currentLocationName: 'Odoak', currentLocationType: 'City', currentRegion: 'Mountain', currentSeason: 'Spring',
      calendarDays: 0, trinkets: 20, thickbloodDiscount: 2, inventory: [], mapMutations: [], pendingServices: [], usedJourneyServiceIds: [],
      weatherProtectionMoves: 0, weatherProtectionActive: false, travelEncounterRerolls: 0, missiveSettlementIds: [], removedThreatIds: [],
      availableThreatIds: ['odoak'], appliedTransactionIds: [], journalEvents: [],
      graph: { odoak: { id: 'odoak', name: 'Odoak', region: 'Mountain', locationType: 'City', edges: [] } }
    } as ServiceRuntimeState;
    const trinketsAfter = (serviceId: GuildServiceId, targetIds: string[] = []) =>
      resolveGuildService({ transactionId: serviceId, serviceId, state, targetIds, journalNote: '부탁했어요.' }).value?.nextState.trinkets;
    expect(trinketsAfter('scare-tactics', ['odoak'])).toBe(14);
    expect(trinketsAfter('news-from-the-trail')).toBe(18);
  });

  it('gives no Foraging Points while the Titan Rash is not cured (p.99)', () => {
    const rash = ['encounter-remedy:titan-rash-foraging-lock:patient-own'];
    expect(encounterForagingPointMultiplier(rash, 'anyone')).toBe(0);
    expect(encounterForagingPointMultiplier([], 'anyone')).toBe(1);
    expect(describeAilmentWorldConditions(rash, id => id)).toEqual(['티탄 발진이 나을 때까지 채집 포인트를 얻을 수 없어요.']);
  });

  it('says each of them in one sentence', () => {
    expect(describeAilmentWorldConditions([
      ailmentWorldCondition.pawRotOnly('town', true), ailmentWorldCondition.woefulWaters('town'), ailmentWorldCondition.regionalServiceGone('town')
    ], () => '마을', () => '날씨 예보 (Forecast)')).toEqual([
      '마을에 다음에 들르면 발썩음 병만 치료할 수 있어요.',
      '마을에 다음에 들르면 중간 질환을 앓는 환자를 돌봐야 해요.',
      '마을에서는 날씨 예보 (Forecast)을(를) 영영 부탁할 수 없어요.'
    ]);
  });
});

describe('leaving a place in the app', () => {
  const settle = appFunction<(before: object, next: object) => { manualConditions?: string[] }>('settleDeparture', {
    leavePlace, resolveCurrentMapLocationKey: (s: { at: string }) => s.at
  });
  it('is what makes the next stay a new visit', () => {
    const manualConditions = [ailmentWorldCondition.pawRotOnly('town', true)];
    expect(settle({ at: 'town' }, { at: 'wood', manualConditions }).manualConditions).toEqual([ailmentWorldCondition.pawRotOnly('town')]);
    const still = { at: 'town', manualConditions };
    expect(settle({ at: 'town' }, still)).toBe(still);
    const nothing = { at: 'wood' };
    expect(settle({ at: 'town' }, nothing)).toBe(nothing);
  });
});
