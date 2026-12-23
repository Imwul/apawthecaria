import { describe, expect, it } from 'vitest';
import { JOURNEY_GOALS, getDestinationRequirements, urgencyFor } from './rules/journeyEngine';
import {
  FIRST_SEASONS, GOAL_PURPOSE, arrivalLines, byDistance, daysLeftText, deadlineLines, destinationWords, endingOptions, endingSentence, goalStanding, isFirstJourney, journeyGoalName, startWaiting
} from './journeyPages';

describe('starting a Journey', () => {
  it('names every printed Goal in Korean, says why it comes up, and leaves the player\'s own title alone', () => {
    JOURNEY_GOALS.forEach(goal => {
      expect(journeyGoalName(goal.title)).toMatch(/^[가-힣 ]+$/);
      expect(GOAL_PURPOSE[goal.id]).toBeTruthy();
    });
    expect(journeyGoalName(' My Goal ')).toBe(' My Goal ');
    expect(journeyGoalName('원탁의 기사들 원정')).toBe('원탁의 기사들 원정');
  });

  it('lists what is still missing in the order the page asks for it', () => {
    expect(startWaiting({ destination: 'none', reason: ' ', goal: 'none', helpers: ['화분에 심을 식물'] })).toEqual(['목적지', '떠나는 까닭', '여정 목표', '화분에 심을 식물']);
    expect(startWaiting({ destination: 'unmeasured', reason: '봄이라서', goal: 'unnamed' })).toEqual(['목적지까지의 거리', '목표의 이름과 이루는 조건']);
    expect(startWaiting({ destination: 'set', reason: '봄이라서', goal: 'set' })).toEqual([]);
  });

  it('reads a Destination card the way the rules do (p.19)', () => {
    const suits = { '♥': 'north', '♦': 'south', '♣': 'east', '♠': 'west' } as const;
    const places = { north: '북쪽', south: '남쪽', east: '동쪽', west: '서쪽' };
    for (const suit of Object.keys(suits) as Array<keyof typeof suits>) for (let value = 1; value <= 13; value += 1) {
      const rule = getDestinationRequirements({ suit, value });
      const words = destinationWords(suit, Math.min(value, 12));
      expect(words.sentence).toContain(places[rule.direction]);
      expect(words.place).toBe(rule.locationType === 'City' ? '도시' : '정착지');
      expect(words.distance).toContain(String(rule.maximumPaths ?? rule.minimumPaths));
    }
  });

  it('puts the nearest places first and says how many days the Guild allows', () => {
    expect(byDistance([{ name: '나', paths: null }, { name: '다', paths: 9 }, { name: '가', paths: null }, { name: '라', paths: 2 }]).map(row => row.name)).toEqual(['라', '다', '가', '나']);
    expect(deadlineLines(urgencyFor(5), 5, '무명')[0]).toBe('길드 명성이 5(무명)이라 12일 안에 닿아야 해요. 느긋하게 다녀와도 돼요.');
  });
});

describe('ending a Journey', () => {
  it('says how the days went, and never shows a late Journey as zero days left', () => {
    expect(daysLeftText(4, 12)).toBe('남은 날 8일');
    expect(daysLeftText(12, 12)).toBe('남은 날 0일');
    expect(daysLeftText(15, 12)).toBe('기한을 3일 넘김');
    expect(arrivalLines({ origin: 'Odoak', destination: 'Aspengrace', days: 15, limit: 12 })).toEqual([
      'Odoak에서 길을 떠나 15일 만에 Aspengrace에 닿았어요.', '기한 12일을 3일 넘겼어요. 너무 늦은 걸까요?'
    ]);
    expect(arrivalLines({ origin: '', destination: 'Aspengrace', days: 12, limit: 12 })[1]).toContain('꼭 맞춰');
  });

  it('leaves the verdict to the player and says what the app has on record', () => {
    const values = (met: boolean, stakes = false) => endingOptions(met, stakes);
    expect(values(true).map(row => row.value)).toEqual(['success', 'partial', 'failure', 'abandoned']);
    expect(values(false).every(row => !row.disabled)).toBe(true);
    expect(values(false)[0].label).toContain('앱의 기록으로는 아직');
    expect(JSON.stringify(values(true))).not.toContain('길드 명성');
    expect(values(true, true)[0].label).toContain('길드 명성이 5 올라요');
    expect(endingSentence('failure', '영감 수집')).toContain('이루지 못했어요');
  });

  it('tells how far the Goal came without urging an arrived traveller onward', () => {
    expect(goalStanding({}, { done: 3, total: 3 })).toContain('이대로 목적지까지');
    expect(goalStanding({}, { done: 3, total: 3 }, true)).toBe('조건을 모두 채웠어요.');
    expect(goalStanding({}, { done: 2, total: 5, regions: [] }, true)).toBe('5곳 가운데 2곳 · 3곳 모자라요');
  });
});

describe('the time of year (p.18)', () => {
  it('is the player’s to say before the very first Journey only', () => {
    expect(isFirstJourney({ completedSeasons: 0, journeyChronicles: [] })).toBe(true);
    expect(isFirstJourney({ completedSeasons: 1 })).toBe(false);
    expect(isFirstJourney({ journeyChronicles: [{}] })).toBe(false);
    expect(isFirstJourney({ journeyActive: true })).toBe(false);
    expect(isFirstJourney({ downtimeRequired: true })).toBe(false);
    expect(FIRST_SEASONS.map(row => row.value)).toEqual(['Spring', 'Summer', 'Autumn', 'Winter']);
  });
});
