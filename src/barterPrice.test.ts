import { describe, expect, it } from 'vitest';
import { barterCardAim, barterCardStory, barterLeftStory, barterPaidStory, barterRarityWords } from './barterPrice';

describe('what the card of a Barter says (p.35)', () => {
  it('names the Rarity when the card reaches or passes it', () => {
    expect(barterCardStory(11, 5)).toBe('카드 값은 11. 희귀도 5보다 높아서 바로 바꾸기로 했어요.');
    expect(barterCardStory(5, 5)).toBe('카드 값은 5. 희귀도 5와 같아서 바로 바꾸기로 했어요.');
  });

  it('never speaks of a Rarity every card reaches', () => {
    for (const rarity of [0, 1]) {
      const said = [barterCardStory(11, rarity), barterCardStory(1, rarity), barterRarityWords(rarity, 2, ['현지 -2']), barterCardAim(rarity)];
      expect(said.join(' ')).not.toMatch(/희귀도 [01](?!\d)/);
      expect(said[0]).toBe('카드 값은 11. 여기서는 흔한 재료라 어떤 카드가 나와도 괜찮았어요. 바로 바꾸기로 했어요.');
    }
    expect(barterRarityWords(0, 2, ['현지 -2'])).toBe('여기서는 흔해서 어떤 카드가 나와도 받아요 (기본 희귀도 2, 현지 -2)');
    expect(barterRarityWords(7, 5, ['유행 +2'])).toBe('희귀도 7 (기본 5, 유행 +2)');
    expect(barterRarityWords(7, 7, [])).toBe('희귀도 7');
  });

  it('says how far a low card fell short, and how that ended', () => {
    expect(barterCardStory(3, 8)).toBe('카드 값은 3. 희귀도 8에 5만큼 모자라요. 값을 더 치르면 받을 수 있어요.');
    expect(barterPaidStory(8, 5)).toBe('희귀도 8에 모자란 5만큼 값을 치르고 물건을 바꿨어요.');
    expect(barterLeftStory(8, 5)).toBe('희귀도 8에 5만큼 모자랐지만 값을 치르지 않고 빈손으로 돌아섰어요.');
  });
});
