import { describe, expect, it } from 'vitest';
import { REAGENTS, resolveForaging } from './rules';
import {
  addForagePart, basketCount, basketSelections, basketTime, findForageRows, forageHours, forageRows, groupForageRows, missedTarget, pressForagePart,
  type ForageRow, delveTimeRunsShort, delveTimeStory } from './foragingScene';

const forage = (card: number, foragingPoints = 0, season: 'Spring' | 'Summer' | 'Autumn' | 'Winter' = 'Summer') => resolveForaging({
  transactionId: 'scene',
  state: { season, currentRegion: 'Forest', currentLocationType: 'Wilds', foragingPoints, inventory: [], toolIds: ['belt-knife'] },
  forageRegion: 'Forest', locationRelation: 'current', card: { value: card, suit: '♥' }
}).value!;
const rows = (card: number, foragingPoints = 0, season?: 'Spring' | 'Summer' | 'Autumn' | 'Winter') => forageRows({
  candidates: forage(card, foragingPoints, season).candidates, season: season || 'Summer', foragingPoints,
  needed: [{ tag: 'WOUND', threshold: 2 }], toolIds: []
});

describe('what a foraging card turns up', () => {
  it('sorts every Reagent of the place into needed, other and out of reach, losing none', () => {
    const all = rows(7);
    const groups = groupForageRows(all);
    expect(groups.needed.length).toBeGreaterThan(0);
    expect(groups.others.length).toBeGreaterThan(0);
    expect(groups.missed.length).toBeGreaterThan(0);
    expect([...groups.needed, ...groups.others, ...groups.missed].map(row => row.reagentId).sort())
      .toEqual(all.map(row => row.reagentId).sort());
    expect(groups.needed.every(row => row.parts[0].needed.some(tag => tag.tag === 'WOUND' && tag.value >= 2))).toBe(true);
    expect(groups.others.every(row => row.parts.every(part => part.needed.length === 0))).toBe(true);
  });

  it('keeps the printed order inside each group instead of ranking for the player', () => {
    const order = new Map(REAGENTS.map((reagent, index) => [reagent.id, index]));
    const at = groupForageRows(rows(9)).others.map(row => order.get(row.reagentId)!);
    expect([...at].sort((left, right) => left - right)).toEqual(at);
  });

  it('tells card, saved points and points to spend apart exactly as the engine will charge them', () => {
    for (const points of [0, 2, 9]) for (const row of rows(4, points)) {
      const part = row.parts[0].id;
      const spent = resolveForaging({
        transactionId: 'take',
        state: { season: 'Summer', currentRegion: 'Forest', currentLocationType: 'Wilds', foragingPoints: points, inventory: [], toolIds: ['belt-knife'] },
        forageRegion: 'Forest', locationRelation: 'current', card: { value: 4, suit: '♥' },
        targetReagentId: row.reagentId, parts: [{ preparationId: part, quantity: 1 }], spendForagingPoints: row.reach === 'spend'
      }).value!;
      expect(spent.gatheredItems.length, row.name).toBe(row.reach === 'missed' ? 0 : 1);
      expect(spent.foragingPointsSpent).toBe(row.reach === 'spend' ? row.gap : 0);
    }
  });

  it('offers every Part that grows this Season, saying which Tool the Remedy will want', () => {
    const cherry = REAGENTS.find(row => row.canonicalName === 'Cherry Trees')!;
    const summer = rows(12, 0, 'Summer').find(row => row.reagentId === cherry.id)!;
    const spring = rows(12, 0, 'Spring').find(row => row.reagentId === cherry.id)!;
    const cooked = cherry.preparations.find(part => part.name === 'Cherries' && part.method === 'COOKED')!;
    expect(summer.parts.find(part => part.id === cooked.id)!.missingTools.length).toBeGreaterThan(0);
    expect(spring.parts.some(part => part.id === cooked.id)).toBe(false);
  });

  it('leaves out what an Ailment or Encounter has closed here', () => {
    const closed = rows(9)[0].reagentId;
    const open = forageRows({ candidates: forage(9).candidates, season: 'Summer', foragingPoints: 0, needed: [], toolIds: [], excluded: id => id === closed });
    expect(open.some(row => row.reagentId === closed)).toBe(false);
  });

  it('finds a Reagent by its name, its Part or its effect', () => {
    const all = rows(9);
    const row = all.find(candidate => /[가-힣]/u.test(candidate.name))!;
    expect(findForageRows(all, row.name.slice(0, 5))).toContain(row);
    expect(findForageRows(all, '')).toHaveLength(all.length);
    expect(findForageRows(all, '없는이름없는이름')).toEqual([]);
  });
});

describe('the basket', () => {
  const row = (change: Partial<ForageRow> = {}): ForageRow => ({
    reagentId: 'a', name: 'A', rarity: 5, why: '', reach: 'card', gap: 0, relevant: true, single: false, parts: [], ...change
  });

  it('puts a Part in, takes it out again, and starts over with another Reagent', () => {
    const one = pressForagePart(null, row(), 'leaf')!;
    const two = pressForagePart(one, row(), 'root')!;
    expect(basketCount(two)).toBe(2);
    expect(pressForagePart(two, row(), 'leaf')!.parts).toEqual({ root: 1 });
    expect(pressForagePart(one, row(), 'leaf')).toBeNull();
    expect(pressForagePart(two, row({ reagentId: 'b' }), 'bark')).toEqual({ reagentId: 'b', parts: { bark: 1 } });
    expect(basketSelections(addForagePart(two, 'leaf'))).toEqual([{ preparationId: 'leaf', quantity: 2 }, { preparationId: 'root', quantity: 1 }]);
  });

  it('swaps instead of adding when only one bottle may be taken', () => {
    const musk = row({ single: true });
    expect(pressForagePart(pressForagePart(null, musk, 'x'), musk, 'y')!.parts).toEqual({ y: 1 });
  });

  it('counts an hour for every Part after the first (p.32)', () => {
    expect(forageHours(1, 1)).toEqual({ hours: 1, reason: '찾는 데 1시간' });
    expect(forageHours(2, 3).hours).toBe(4);
    expect(basketTime({ hours: 1 }, 3)).toEqual({ words: '3시간 (찾는 데 1시간, 더 담은 2개에 2시간)', full: false });
    expect(basketTime({ hours: 2 }, 1).words).toBe('2시간');
    expect(basketTime({ hours: 1, flat: true }, 4)).toEqual({ words: '1시간', full: false });
    expect(basketTime({ hours: null }, 4)).toEqual({ words: '', full: false });
  });

  it('p.37: says what more Parts take from the leftover hours, and stops when none are left', () => {
    expect(basketTime({ hours: 1, spare: 2 }, 1)).toEqual({ words: '', full: false });
    expect(basketTime({ hours: 1, spare: 2 }, 2)).toEqual({ words: '더 담은 1개에 1시간 더 (1시간 남아요)', full: false });
    expect(basketTime({ hours: 1, spare: 2 }, 3)).toEqual({ words: '더 담은 2개에 2시간 더 (남는 시간이 없어요)', full: true });
    expect(basketTime({ hours: 2, spare: 0 }, 1).full).toBe(true);
  });
});

describe('leaving empty-handed (p.32)', () => {
  it('names the nearest needed Reagent the card did not reach, which the engine accepts as a miss', () => {
    const all = rows(3);
    const target = missedTarget(all)!;
    expect(target.relevant).toBe(true);
    const missed = resolveForaging({
      transactionId: 'miss',
      state: { season: 'Summer', currentRegion: 'Forest', currentLocationType: 'Wilds', foragingPoints: 0, inventory: [], toolIds: ['belt-knife'] },
      forageRegion: 'Forest', locationRelation: 'current', card: { value: 3, suit: '♥' }, targetReagentId: target.reagentId, declineGather: true
    });
    expect(missed.value?.foragingPointsGained).toBe(1);
  });

  it('has nothing to call a miss when everything was within reach', () => {
    expect(missedTarget(rows(3).map(row => ({ ...row, reach: 'card' as const })))).toBeNull();
  });
});

describe('a search made for a Barrow Challenge', () => {
  it('says what it did to the Barrow timer, whichever way that timer runs', () => {
    expect(delveTimeStory({ delveId: 'uneasy-sleep', timer: 4 }, { delveId: 'uneasy-sleep', timer: 3 })).toEqual(['고분 타이머가 1 줄어 3 남았어요.']);
    expect(delveTimeStory({ delveId: 'inside-job', timer: 4 }, { delveId: 'inside-job', timer: 5 })).toEqual(['고분 타이머가 1 올라 5까지 찼어요.']);
    expect(delveTimeStory({ delveId: 'uneasy-sleep', timer: 3 }, { delveId: 'uneasy-sleep', timer: 5 })).toEqual(['고분 타이머가 2 늘어 5 남았어요.']);
    expect(delveTimeStory(null, null)).toEqual([]);
  });

  it('tells how it ended when the last hour was spent (p.118-121)', () => {
    expect(delveTimeStory({ delveId: 'uneasy-sleep', timer: 1 }, null)[0]).toContain('큰짐승이 깨어났어요');
  });

  it('marks only a deadline that is near', () => {
    expect(delveTimeRunsShort({ delveId: 'uneasy-sleep', timer: 2 })).toBe(true);
    expect(delveTimeRunsShort({ delveId: 'inside-job', timer: 2 })).toBe(false);
    expect(delveTimeRunsShort({ delveId: 'inside-job', timer: 9 })).toBe(true);
    expect(delveTimeRunsShort({ delveId: 'suitable-furnishings', timer: 0 })).toBe(false);
  });
});
