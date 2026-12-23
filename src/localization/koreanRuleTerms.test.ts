import { describe, expect, it } from 'vitest';
import { finishKoreanRuleTerms, settleKoreanParticles, withKoreanParticle } from './koreanRuleTerms';

describe('last pass over Korean rule lines', () => {
  it('turns leftover rule words into Korean and mends the particle behind them', () => {
    expect(finishKoreanRuleTerms('Handmade Pot을 가방에 넣고 이번 여정이 끝날 때까지 Carry +1을 기록합니다.'))
      .toBe('수제 항아리를 가방에 넣고 이번 여정이 끝날 때까지 소지 한도 +1을 기록합니다.');
    expect(finishKoreanRuleTerms('Waxed Satchel가 없으면 젖습니다.')).toBe('방수 가방이 없으면 젖습니다.');
    expect(finishKoreanRuleTerms('이 위치에서 다시 Move/Forage할 수 없음')).toBe('이 위치에서 다시 이동·채집할 수 없음');
    expect(finishKoreanRuleTerms('Spring에 얻을 Bog 영약재 부위')).toBe('봄에 얻을 늪지 영약재 부위');
  });

  it('reads a part line the way the bag shows it', () => {
    expect(finishKoreanRuleTerms('선택한 영약재 부위 획득 · Leech · Leech · APPLIED'))
      .toBe('선택한 영약재 부위 획득 · Leech (거머리) · 거머리 (Leech) · 발라 사용');
  });

  it('leaves tags, ranks, titles, and already explained names alone', () => {
    const line = 'Big Fish(큰 물고기)를 찾고 길드 명성이 Trusted 이상이면 [FAIR 4]를 얻습니다.';
    expect(finishKoreanRuleTerms(line)).toBe(line);
    const title = '“Need For Speed”에서 적용할 원문 분기를 고르세요.';
    expect(finishKoreanRuleTerms(title)).toBe(title);
    expect(finishKoreanRuleTerms('Rotate your Flightpath.')).toBe('Rotate your Flightpath.');
  });

  it('picks the particle by the final sound', () => {
    expect(withKoreanParticle('진주', '을(를)')).toBe('진주를');
    expect(withKoreanParticle('흥미로운 소문', '을(를)')).toBe('흥미로운 소문을');
    expect(withKoreanParticle('물', '으로')).toBe('물로');
  });
});

describe('particles left open by assembled messages', () => {
  it('closes them after the name is known and reads Latin names where it can', () => {
    expect(settleKoreanParticles('꿀을(를) 잃고 숲(으)로, 감은(는) 남았습니다.')).toBe('꿀을 잃고 숲으로, 감은 남았습니다.');
    expect(settleKoreanParticles('Tickbitten (진드기 물림)을(를) 치료')).toBe('Tickbitten (진드기 물림)을 치료');
    expect(settleKoreanParticles('「물의 길」(으)로 이동')).toBe('「물의 길」로 이동');
    // 영어로 끝나는 이름은 소리 내어 읽은 대로 붙는다
    expect(settleKoreanParticles('New Dam(으)로, Odoak을(를)')).toBe('New Dam으로, Odoak을');
    expect(settleKoreanParticles('희귀도 3이(가) 필요')).toBe('희귀도 3이 필요');
    expect(settleKoreanParticles('Moatcourt(으)로 이동')).toBe('Moatcourt로 이동');
    expect(settleKoreanParticles('Odoak을(를) 떠나 Obridge와(과) Spoolkeep 사이로')).toBe('Odoak을 떠나 Obridge와 Spoolkeep 사이로');
    expect(settleKoreanParticles('Glasswall(으)로 이동')).toBe('Glasswall로 이동');
    expect(settleKoreanParticles('Boat(으)로 이동')).toBe('Boat(으)로 이동');
  });

  it('lets the Korean name before a bracketed English one decide the particle', () => {
    expect(settleKoreanParticles('발썩음 병 (Paw Rot)이(가) 나았어요')).toBe('발썩음 병 (Paw Rot)이 나았어요');
    expect(settleKoreanParticles('월간 껍질 벗기 (Monthly Chore)이(가) 나았어요')).toBe('월간 껍질 벗기 (Monthly Chore)가 나았어요');
    expect(settleKoreanParticles('Nettles (쐐기풀)(으)로')).toBe('Nettles (쐐기풀)로');
  });
});
