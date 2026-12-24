import { describe, expect, it } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { DELVE_FINISHED, delveFinishedBy, delvePartsOf } from './barrowParts';
import { delveRunsDown } from './rules/data/barrows';
import { sceneAsk } from './encounterSceneAsk';
import { delveTimeStory } from './foragingScene';
import { forageGuardOf, forageGuards, mayDrawTwiceInRuins, sparedEncounter } from './forageGuards';
import { ENCOUNTERS, REAGENTS, calculateCanonicalForageRarity, isPartLocatable, mycophiliacsRarityFloors, resolveForaging, spendLeftoverHours } from './rules';

const encounterOf = (id: string) => ENCOUNTERS.find(row => row.id === id)!;

describe('p.62, p.70: who can step in while Foraging', () => {
  const beetle = { companionId: 'beetle', usedThisJourney: false };
  const thief = encounterOf('foraging-forest-j-summer');
  const eagle = encounterOf('foraging-meadow-4');

  it('offers the Beetle for a Beast once per Journey, and nobody for a Behemoth', () => {
    expect(forageGuards(thief, { companions: [beetle], toolIds: [] }).map(row => forageGuardOf(row.id))).toEqual(['beetle']);
    expect(forageGuards(thief, { companions: [{ ...beetle, usedThisJourney: true }], toolIds: [] })).toEqual([]);
    expect(forageGuards(eagle, { companions: [beetle], toolIds: [] })).toEqual([]);
  });

  it('offers the Contraption for a Behemoth, and a Bolt only with a Crossbow to shoot it', () => {
    expect(forageGuards(eagle, { companions: [{ companionId: 'cranky-contraption' }], toolIds: ['crossbow', 'bolts'] })
      .map(row => forageGuardOf(row.id))).toEqual(['cranky', 'crossbow']);
    expect(forageGuards(eagle, { companions: [], toolIds: ['bolts'] })).toEqual([]);
    expect(forageGuards(encounterOf('foraging-loch-3'), { companions: [beetle], toolIds: ['crossbow', 'bolts'] })).toEqual([]);
  });

  it('stands beside the printed choices, and leaves nothing to happen once pressed', () => {
    const guards = forageGuards(thief, { companions: [beetle], toolIds: [] });
    const ask = sceneAsk({ reputation: 5, trinkets: 1, toolIds: [], beetleReady: false, guards, availability: () => ({ available: true, reasons: [] }) }, thief);
    expect(ask.auto).toBeUndefined();
    expect(ask.choices.at(-1)?.action).toBe('딱정벌레에게 맡기기');
    expect(ask.choices.length).toBeGreaterThan(1);
    expect(sparedEncounter(thief)).toMatchObject({ choices: [], mandatoryEffects: [] });
    expect(sparedEncounter(thief).id).not.toBe(thief.id);
  });
});

describe('p.15: two cards in ruins and Barrows', () => {
  const search = { mechanic: 'titanwise', source: 'standard', region: 'Bog', here: true, locationType: 'Barrow' };
  it('also counts a search inside a Barrow challenge', () => {
    expect(mayDrawTwiceInRuins(search)).toBe(true);
    expect(mayDrawTwiceInRuins({ ...search, source: 'barrow-delve' })).toBe(true);
    expect(mayDrawTwiceInRuins({ ...search, here: false, region: 'Titan' })).toBe(true);
  });
  it('does not count other places, other Familiars, or what somebody else brings back', () => {
    expect(mayDrawTwiceInRuins({ ...search, locationType: 'Wilds' })).toBe(false);
    expect(mayDrawTwiceInRuins({ ...search, mechanic: 'brushwise' })).toBe(false);
    expect(mayDrawTwiceInRuins({ ...search, source: 'familiar-independent' })).toBe(false);
    expect(mayDrawTwiceInRuins({ ...search, source: 'companion-wasp' })).toBe(false);
  });
  it('asks the same way in every search the player starts', () => {
    expect(partOf('executeForageDraw')).toContain('drawForageCard(');
    expect(partOf('handleScroungeForage')).toContain('drawForageCard(');
  });
});

describe('p.37: Scrounging', () => {
  it('owes no more hours for a search the leftover Timers already paid for', () => {
    const owed = appFunction<(pending: { timerCostAfterEncounter: number }, printed?: number) => number>('forageHoursStillOwed');
    expect(owed({ timerCostAfterEncounter: 0 }, 2)).toBe(0);
    expect(owed({ timerCostAfterEncounter: 1 }, 2)).toBe(2);
    expect(owed({ timerCostAfterEncounter: 2 })).toBe(2);
  });

  it('takes one more hour from every leftover Timer for each Part after the first (p.33)', () => {
    const patient = { id: 'p', status: 'cured', ailments: [], timers: [
      { id: 'a', ailmentInstanceId: 'a', current: 4, maximum: 9, status: 'active' }, { id: 'b', ailmentInstanceId: 'b', current: 2, maximum: 9, status: 'active' }
    ] };
    const spend = appFunction<(s: unknown, hours: number) => { patients: Array<typeof patient> }>('spendLeftoverSearchHours', {
      spendLeftoverHours, toLeaveRuntime: (_s: unknown, who: unknown) => ({ patient: who }),
      applyLeaveRuntime: (s: object, runtime: { patient: unknown }) => ({ ...s, patients: [runtime.patient] })
    });
    const state = { activePatientId: 'p', patients: [patient] };
    expect(spend(state, 2).patients[0].timers.map(timer => timer.current)).toEqual([2, 0]);
    expect(spend(state, 0)).toBe(state);
    expect(partOf('takeForageParts')).toContain('spendLeftoverSearchHours(');
  });

  it('knows which searches were paid for in advance, and what is left for more Parts', () => {
    const spare = appFunction<(s: unknown, pending: { transactionId: string }) => number | undefined>('spareSearchHours');
    expect(spare({ scroungingMode: true, scroungingTimer: 2 }, { transactionId: 'scrounge:foraging:1' })).toBe(2);
    expect(spare({ scroungingMode: false, scroungingTimer: 0 }, { transactionId: 'scrounge:foraging:1' })).toBe(0);
    expect(spare({ scroungingMode: true, scroungingTimer: 2 }, { transactionId: 'forage:1' })).toBeUndefined();
  });

  it('only guarantees a Part that can be found in this Region and this Season', () => {
    const outOfSeason = REAGENTS.find(row => row.seasonAvailability.Winter === 'Unavailable')!;
    const region = (['Forest', 'Meadow', 'Bog', 'Loch', 'Mountain', 'Titan'] as const).find(row => outOfSeason.regionAvailability[row] !== 'Unavailable')!;
    expect(isPartLocatable(outOfSeason, outOfSeason.preparations[0], region)).toBe(true);
    expect(isPartLocatable(outOfSeason, outOfSeason.preparations[0], region, 'Winter')).toBe(false);
    const hawthorn = REAGENTS.flatMap(row => row.preparations.map(part => ({ row, part })))
      .find(({ part }) => part.specialRules.some(rule => rule.effect.type === 'customEffect' && rule.effect.code === 'SPRING_ONLY_PART'))!;
    const home = (['Forest', 'Meadow', 'Bog', 'Loch', 'Mountain', 'Titan'] as const).find(row => hawthorn.row.regionAvailability[row] !== 'Unavailable')!;
    expect(isPartLocatable(hawthorn.row, hawthorn.part, home, 'Autumn')).toBe(false);
  });
});

describe('p.176 Picked Clean', () => {
  it('charges at least 10 for the Reagents it names', () => {
    const floors = mycophiliacsRarityFloors(['mycophiliacs:mushroom-rarity-10:meadow-1'], 'meadow-1');
    const mushroom = REAGENTS.find(row => floors[row.id] && row.regionAvailability.Meadow !== 'Unavailable' && row.seasonAvailability.Autumn !== 'Unavailable'
      && (calculateCanonicalForageRarity(row, 'Meadow', 'Autumn', []) || 99) < 9)!;
    const search = (reagentRarityFloors?: Record<string, number>) => resolveForaging({
      transactionId: 't', forageRegion: 'Meadow', locationRelation: 'current', card: { value: 9, suit: '♥' }, reagentRarityFloors,
      state: {
        season: 'Autumn', currentRegion: 'Meadow', currentLocationType: 'Wilds', adjacentRegions: [], foragingPoints: 0,
        inventory: [], toolIds: [], tools: [], patient: null, conditions: []
      }
    }).value!.candidates.find(row => row.reagentId === mushroom.id)!;
    expect(search()).toMatchObject({ cardSuccess: true });
    expect(search(floors)).toMatchObject({ rarity: 10, cardSuccess: false });
  });
});

describe('p.33: the Bags are checked before a Barrow Timer runs down', () => {
  const [sleepy] = REAGENTS.flatMap(reagent => reagent.preparations.map(row => ({
    reagent, row, value: row.tags.filter(tag => tag.tag === 'SLEEP').reduce((sum, tag) => sum + tag.value, 0)
  }))).filter(row => row.value === 3);
  const item = (id: string, search?: string) => ({
    id, name: id, type: 'reagent', canonicalReagentId: sleepy.reagent.id, preparationId: sleepy.row.id,
    ...(search ? { provenance: { acquisitionId: id, source: 'forage', sourceTransactionId: search } } : {})
  });
  const searchRunsDelveDown = appFunction('searchRunsDelveDown', { delveRunsDown });
  const finished = appFunction<(s: unknown, pending: unknown, after?: unknown) => boolean>('delveFinishedBySearch', { delveFinishedBy, delvePartsOf, searchRunsDelveDown });
  const search = { transactionId: 'now', source: 'barrow-delve' };
  const inside = (...bag: unknown[]) => ({ activeDelve: { delveId: 'uneasy-sleep', timer: 4, currentStep: 'challenge' }, bag });

  it('counts what this search gathered, and what its Encounter gave or took', () => {
    expect(finished(inside(item('a', 'before'), item('b', 'now')), search)).toBe(true);
    expect(finished(inside(item('a', 'before')), search, inside(item('a', 'before'), item('gift')))).toBe(true);
    expect(finished(inside(item('a', 'before'), item('b', 'now')), search, inside(item('b', 'now')))).toBe(false);
    expect(finished(inside(item('a', 'before'), item('b', 'now')), { ...search, source: 'standard' })).toBe(true);
  });

  it('does not count a Bag that was full enough before, or what a Familiar brings from an errand of their own', () => {
    expect(finished(inside(item('a', 'before'), item('b', 'before'), item('c', 'now')), search)).toBe(false);
    expect(finished(inside(item('a', 'before'), item('b', 'now')), { ...search, source: 'familiar-independent' })).toBe(false);
    expect(finished({ ...inside(item('a', 'now'), item('b', 'now')), activeDelve: null }, search)).toBe(false);
  });

  it('says how much of the change was the search and how much the Encounter', () => {
    const told = (before: number, after: number, hours: number, bags: [unknown[], unknown[]] = [[], []], delveId = 'uneasy-sleep') =>
      appFunction<(before: unknown, after: unknown, pending: unknown) => string[]>('delveTimeLines', {
        DELVE_FINISHED, delveTimeStory, searchRunsDelveDown, delveFinishedBySearch: finished, explainForageTime: appFunction('explainForageTime')
      })(...bags.map((bag, index) => ({ activeDelve: { delveId, timer: index ? after : before, currentStep: 'challenge' }, bag })) as [unknown, unknown],
        { ...search, timerCostAfterEncounter: hours });
    expect(told(4, 1, 2)).toEqual(['고분 타이머가 3 줄어 1 남았어요 (채집 -2, 조우 -1).']);
    expect(told(4, 5, 1)).toEqual(['고분 타이머가 1 늘어 5 남았어요 (채집 -1, 조우 +2).']);
    expect(told(4, 4, 2)).toEqual(['고분 타이머는 그대로 4 남았어요 (채집 -2, 조우 +2).']);
    expect(told(4, 6, 3, [[item('a', 'before')], [item('a', 'before'), item('b', 'now')]])).toEqual(['고분 타이머가 2 늘어 6 남았어요.', DELVE_FINISHED['uneasy-sleep']]);
    // At 0 the Timer stops, so the two no longer add up to what was printed.
    expect(told(3, 0, 1, [[], []], 'potent-poison')).toEqual(['고분 타이머가 3 줄어 0 남았어요.']);
    expect(told(4, 5, 3, [[], []], 'inside-job')).toEqual(['고분 타이머가 1 올라 5까지 찼어요.']);
  });
});
