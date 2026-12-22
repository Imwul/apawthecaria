import { describe, expect, it } from 'vitest';
import { ENCOUNTER_TITLE_KO, localizePromptHeading } from './encounterTitleKo';

describe('localizePromptHeading', () => {
  it('swaps leading English encounter names for their Korean titles', () => {
    expect(localizePromptHeading('What Remains · 빌린 도구를 돌려줄까요?')).toBe('남겨진 것 · 빌린 도구를 돌려줄까요?');
    expect(localizePromptHeading('Damselfly 길동무 칸 만들기')).toBe('실잠자리 길동무 칸 만들기');
    expect(localizePromptHeading('Right Place, Wrong Time · 가장 가까운 정착지')).toBe('하필 이런 때 · 가장 가까운 정착지');
    expect(localizePromptHeading('Password · p.184')).toBe('암호 · p.184');
  });

  it('leaves proper nouns and Korean text alone', () => {
    expect(localizePromptHeading('Knowers에게 Sketch를 건넬까요?')).toBe('Knowers에게 Sketch를 건넬까요?');
    expect(localizePromptHeading('Obridge · 물물교환')).toBe('Obridge · 물물교환');
    expect(localizePromptHeading('여행 기록 선택')).toBe('여행 기록 선택');
  });
  it('names scenes by what happens in them, not word by word', () => {
    // Fowl Fare is the fare for a ride on a bird; the flock is sheep; Preserved is what the bog keeps.
    expect(ENCOUNTER_TITLE_KO['Fowl Fare']).toBe('새 등에 얻어 타기');
    expect(ENCOUNTER_TITLE_KO['Flock Full Of Trouble']).toContain('양 떼');
    expect(ENCOUNTER_TITLE_KO.Preserved).not.toContain('식품');
    expect(ENCOUNTER_TITLE_KO['Tall Tales']).toContain('허풍');
    expect(ENCOUNTER_TITLE_KO["Sorry, We've Misplaced Your Order"]).toContain('흘린');
    expect(ENCOUNTER_TITLE_KO['Alls Fair In Snow And War']).not.toContain('눈싸움');
    expect(ENCOUNTER_TITLE_KO.Nursery).toBe('묘목장');
    expect(ENCOUNTER_TITLE_KO['Hot Tea']).toContain('소문');
  });

  it('keeps every title short, Korean and free of retired terms', () => {
    for (const [english, korean] of Object.entries(ENCOUNTER_TITLE_KO)) {
      expect(korean, english).toMatch(/[가-힣]/);
      expect(korean.length, english).toBeLessThanOrEqual(16);
      expect(korean, english).not.toMatch(/야수|맹수|거수|배낭|질병|부산물|당신|그들/);
    }
  });
});
