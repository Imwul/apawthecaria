import { describe, expect, it } from 'vitest';
import { contestGap, followUpCardPlan } from './followUpCards';
import { ENCOUNTERS } from './rules/data/encounters';

const card = (suit: string, value: number) => ({ suit, value });
const planFor = (encounterId: string, choiceId: string, cards: Array<{ suit: string; value: number }> = [], toolIds: string[] = []) => (
  followUpCardPlan({ encounter: ENCOUNTERS.find(row => row.id === encounterId), choiceId, cards, toolIds })
);

describe('follow-up card plan', () => {
  it('names whose card each contest draw is and marks the side it counts for', () => {
    const plan = planFor('travel-loch-5-6', 'grabby-paws', [card('♥', 9), card('♣', 4)])!;
    expect(plan.count).toBe(2);
    expect(plan.owners).toEqual(['내 카드', '물고기']);
    expect(plan.deciding.map(row => row.mine)).toEqual([true, false]);
    expect(contestGap(plan.deciding)).toBe(5);
    expect(plan.tied).toBe(false);
  });

  it('asks both sides to draw again after a tie and judges only the last round', () => {
    const tied = planFor('travel-loch-5-6', 'grabby-paws', [card('♥', 7), card('♣', 7)])!;
    expect(tied).toMatchObject({ count: 4, tied: true, deciding: [] });
    expect(tied.hint).toContain('다시 뽑');

    const settled = planFor('travel-loch-5-6', 'grabby-paws', [card('♥', 7), card('♣', 7), card('♦', 2), card('♠', 10)])!;
    expect(settled.tied).toBe(false);
    expect(contestGap(settled.deciding)).toBe(-8);
  });

  it('gives an armed traveller the extra card, and deer one card per weapon brought to the trial', () => {
    expect(planFor('travel-loch-j-summer', 'ship-to-ship-combat')!.count).toBe(3);
    expect(planFor('travel-loch-j-summer', 'ship-to-ship-combat', [], ['crossbow'])!.owners)
      .toEqual(['내 카드', '내 석궁', '해적 1', '해적 2']);
    expect(planFor('foraging-bog-m-autumn', 'instant-trial', [], ['weapon', 'weapon'])!.count).toBe(4);
    // Scrap: the crossbow only counts with bolts to fire.
    expect(planFor('foraging-mountain-8', 'scrap', [], ['crossbow'])!.count).toBe(3);
    expect(planFor('foraging-mountain-8', 'scrap', [], ['crossbow', 'bolts'])!.count).toBe(4);
  });

  it('reveals the Not-Cat cards one lost comparison at a time', () => {
    const draws = [card('♥', 3), card('♠', 12), card('♦', 4), card('♣', 6)];
    const counts = [0, 2, 3, 4].map(taken => planFor('foraging-titan-5', 'flee-and-resolve', draws.slice(0, taken))!.count);
    expect(counts).toEqual([2, 3, 4, 4]);
    expect(planFor('foraging-titan-5', 'flee-and-resolve', [card('♥', 12), card('♠', 3)])!.count).toBe(2);
  });

  it('keeps What Remains playable without the investigation card', () => {
    expect(planFor('foraging-titan-7', 'attend-to-the-remains')).toMatchObject({ count: 1, optional: true });
  });

  it('never asks for a card on a branch whose printed text has no draw', () => {
    expect(planFor('travel-forest-m-winter', 'roadside-tea')).toBeNull();
  });
});
