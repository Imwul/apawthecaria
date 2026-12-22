import { describe, expect, it } from 'vitest';
import { currentTermsKo } from './currentTermsKo';

describe('currentTermsKo', () => {
  it('replaces the retired words and fixes the particle after them', () => {
    expect(currentTermsKo('야수가 거수를 보고 야수와 거수로 갈라졌다.')).toBe('동물이 큰짐승을 보고 동물과 큰짐승으로 갈라졌다.');
    expect(currentTermsKo('거대 야수라면 야수였던 야수들의 배낭')).toBe('큰짐승이라면 동물이었던 동물들의 가방');
    expect(currentTermsKo('내 합계가 더 높음 · 쫓아내고 Guild Reputation +1')).toBe('내 합계가 더 높음 · 쫓아내고 길드 명성 +1');
  });
});
