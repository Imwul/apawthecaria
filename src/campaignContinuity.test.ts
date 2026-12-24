import { describe, expect, it } from 'vitest';
import { applyManualCalendarAdjustment, getCampaignNextAction, inferCompletedSeasons } from './campaignContinuity';

describe('campaign continuity', () => {
  const journey = { bio: { name: '솔' }, journeyActive: true, journeyDestination: 'Widrow', calendarDays: 3, calendarMaxDays: 12 };
  const next = (more: Parameters<typeof getCampaignNextAction>[0]) => getCampaignNextAction({ ...journey, ...more });

  it('names what is to be done before another Move', () => {
    expect(next({}).actionId).toBe('travel-next');
    expect(next({ pendingEncounter: { id: 'travel' } }).title).toBe('열어 둔 이동 조우를 이어가세요');
    expect(next({ pendingEncounter: { encounter: { encounterType: 'social' } } }).title).toBe('열어 둔 사교 조우를 이어가세요');
    expect(next({ pendingForaging: { id: 'forage' }, activeAilment: { id: 'patient' } }).title).toBe('채집 결과를 끝까지 확인하세요');
    expect(next({ activeAilment: { id: 'patient' } }).title).toBe('필요한 약효부터 살펴보세요');
    expect(next({ scroungingMode: true }).title).toBe('떠나기 전, 조금 더 머물러도 좋아요');
    expect(next({ needsLocalHelpBeforeMove: true }).title).toBe('이 길목의 동물을 도와주세요');
    expect(next({ pendingForaging: { id: 'forage' }, manualEffectQueue: [{ id: 'manual' }] }).actionId).toBe('manual-effect');
    expect(next({ pursuedByBehemoth: { id: 'chase' } }).actionId).toBe('behemoth-chase');
    expect(next({ activeDelve: { id: 'barrow' } }).actionId).toBe('active-delve');
  });

  it('hands arrival and a saved ending draft to the end of the Journey, after the last Encounter', () => {
    const arrived = { journey: { journeyId: 'journey-1', destinationId: 'obridge', status: 'active' as const }, currentMapLocationId: 'obridge', currentLocationName: 'Obridge', journeyDestination: 'Obridge' };
    expect(next(arrived).actionId).toBe('journey-end');
    expect(next({ ...arrived, pendingEncounter: { id: 'destination-encounter' } }).actionId).toBe('pending-encounter');
    expect(next({ ...arrived, journey: { ...arrived.journey, status: 'ending' }, pendingEnding: { journeyId: 'journey-1', selectedOutcome: 'partial' } }).actionId).toBe('journey-end');
  });

  it('finishes a waiting scene before the rest, the next season or a new Journey', () => {
    const resting = { journeyActive: false, downtimeRequired: true, downtimeCompleted: false };
    expect(next({ ...resting, manualEffectQueue: [{ effectId: 'manual:waiting' }] }).actionId).toBe('manual-effect');
    expect(next(resting).actionId).toBe('downtime-activities');
    expect(next({ journeyActive: false, downtimeCompleted: true }).actionId).toBe('season-advance');
    expect(next({ journeyActive: false }).actionId).toBe('start-journey');
  });

  it('keeps the journey and cumulative clocks aligned during a manual correction', () => {
    const forward = applyManualCalendarAdjustment({ calendarDays: 2, calendarMaxDays: 12, cumulativeDays: 17, calendarHistory: [] }, 5);
    expect(forward.calendarDays).toBe(5);
    expect(forward.cumulativeDays).toBe(20);
    expect(forward.calendarHistory.at(-1)).toContain('지난 날 +3');

    const back = applyManualCalendarAdjustment(forward, 3);
    expect(back.calendarDays).toBe(3);
    expect(back.cumulativeDays).toBe(18);
    expect(back.calendarHistory.at(-1)).toContain('지난 날 -2');

    const repaired = applyManualCalendarAdjustment({ calendarDays: 2, calendarMaxDays: 12, cumulativeDays: 1, calendarHistory: [] }, 2);
    expect(repaired).toMatchObject({ calendarDays: 2, cumulativeDays: 2 });
  });

  it('never invents completed seasons from elapsed days in a legacy save', () => {
    expect(inferCompletedSeasons({ completedSeasons: undefined, journals: [] })).toBe(0);
    expect(inferCompletedSeasons({
      completedSeasons: undefined,
      journals: [
        { id: 'season_settle_1', title: '계절 정산 결과 (봄 → 여름)' },
        { id: 'unrelated', title: '30일 동안 걸었다' },
        { id: 'season:2:random:journal', title: '계절 전환: 여름 → 가을' }
      ]
    })).toBe(2);
    expect(inferCompletedSeasons({ completedSeasons: 4, journals: [] })).toBe(4);
    expect(inferCompletedSeasons({ completedSeasons: '3', journals: [] })).toBe(3);
  });
});
