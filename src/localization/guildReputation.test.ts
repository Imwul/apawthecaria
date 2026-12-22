import { describe, expect, it } from 'vitest';

import {
  guildReputationRank,
  normalizeCanonicalGuildReputationTerms,
  normalizeGuildReputationTerms
} from './guildReputation';

describe('길드 명성 presentation', () => {
  it('names the four ranks in Korean at their printed thresholds', () => {
    expect([0, 14, 15, 24, 25, 34, 35, 50].map(guildReputationRank)).toEqual([
      '무명', '무명',
      '자리 잡음', '자리 잡음',
      '신망 있음', '신망 있음',
      '신뢰받음', '신뢰받음'
    ]);
  });

  it('brings English, possessive and hybrid names to one Korean term without touching ordinary fame prose', () => {
    expect(normalizeGuildReputationTerms('Guild Reputation 1을 얻습니다.')).toBe('길드 명성 1을 얻습니다.');
    expect(normalizeGuildReputationTerms('길드의 신뢰도가 25 이상입니다.')).toBe('길드 명성이 25 이상입니다.');
    expect(normalizeGuildReputationTerms('Guild 길드 명성를 1 잃습니다.')).toBe('길드 명성을 1 잃습니다.');
    expect(normalizeGuildReputationTerms('명성 2를 얻고 1 평판을 잃습니다.'))
      .toBe('길드 명성 2를 얻고 길드 명성 1을 잃습니다.');
    expect(normalizeGuildReputationTerms('명성을 추가로 얻습니다.')).toBe('길드 명성을 추가로 얻습니다.');
    expect(normalizeGuildReputationTerms('길드 명성 1을 얻습니다.')).toBe('길드 명성 1을 얻습니다.');
    expect(normalizeGuildReputationTerms('Guild Reputation +1')).toBe('길드 명성 +1');
    expect(normalizeGuildReputationTerms('그 음유시인은 오래된 명성을 자랑합니다.')).toBe('그 음유시인은 오래된 명성을 자랑합니다.');
  });

  it('leaves a printed English sentence alone, because it is the key its translation is found by', () => {
    expect(normalizeGuildReputationTerms("The Guild's Reputation is Trusted.")).toBe('Guild Reputation is Trusted.');
    expect(normalizeGuildReputationTerms('Gain 1 Guild Reputation.')).toBe('Gain 1 Guild Reputation.');
    expect(normalizeCanonicalGuildReputationTerms('Lose 1 Reputation.')).toBe('Lose 1 Guild Reputation.');
  });

  it('expands shortened rule-owned Korean copy to the full term', () => {
    expect(normalizeCanonicalGuildReputationTerms('Reputation 2 · 평판과 신뢰도')).toBe('길드 명성 2 · 길드 명성과 길드 명성');
    expect(normalizeCanonicalGuildReputationTerms('명성이 Upstanding이면 거래할 수 있습니다.'))
      .toBe('길드 명성이 신망 있음이면 거래할 수 있습니다.');
  });

  it('turns an English rank into Korean only in a line about 길드 명성', () => {
    expect(normalizeGuildReputationTerms('Guild Reputation이 Upstanding이면 거래할 수 있습니다.'))
      .toBe('길드 명성이 신망 있음이면 거래할 수 있습니다.');
    expect(normalizeGuildReputationTerms('Guild Reputation이 Established 이하입니다.')).toBe('길드 명성이 자리 잡음 이하입니다.');
    expect(normalizeGuildReputationTerms('길드 명성이 Trusted(35+)이면 태워 줍니다.')).toBe('길드 명성이 신뢰받음(35+)이면 태워 줍니다.');
    expect(normalizeGuildReputationTerms('그 동물은 마을에서 Trusted 상인입니다.')).toBe('그 동물은 마을에서 Trusted 상인입니다.');
  });
});
