import { describe, expect, it } from 'vitest';
import {
  abandonSuitableFurnishings, beginBarrowChallenge, delveRunId, drawSuitableFurnishings, waitOutBarrowDelve, FURNISHING_RARITIES, redrawSuitableFurnishings, furnishingsUnderWay, resolveBarrowBarterAttempt, resolveBarrowForageAttempt,
  startBarrowDelve, suitableFurnishingsReward, type BarrowRuntimeState
} from './barrowEngine';
import {
  barterAttemptOver, resolveBarterEncounter, resolveBarterLeave, resolveBarterOffer, resolveBarterPayment, resolveBarterStart,
  type BarterMapNode, type BarterRuntimeState
} from './barterEngine';
import { SOCIAL_ENCOUNTERS } from './data/encounters';
import { REAGENTS } from './data/reagents';
import { migrateSavedRulesState } from './migrations';
import { CURRENT_SCHEMA_VERSION } from './state';

const barrowState = (behemothClass: 'Demanding' | 'Many' = 'Demanding'): BarrowRuntimeState => ({
  currentLocationId: 'wild', calendarDays: 0, reputation: 15, trinkets: 6, carry: 4, speed: 3, inventory: [], companions: [],
  graph: { wild: { id: 'wild', name: 'Wild', region: 'Forest', locationType: 'Wilds', edges: [] } },
  barrows: [{ id: 'barrow-1', name: 'Barrow', behemothClass, locationId: 'wild', removed: false }],
  activeDelve: null, movementBlocked: false, needsLocalHelp: false, nextMoveSpeedOverride: null, pursuit: null, journeyEnded: false,
  appliedTransactionIds: [], journalEvents: [], patients: [], activePatientId: null, patientArchive: []
});
const challenge = (behemothClass: 'Demanding' | 'Many' = 'Demanding') => {
  const started = startBarrowDelve({ transactionId: 'start', state: barrowState(behemothClass), barrowId: 'barrow-1', suit: '♣', journalNote: '들어섰어요.' }).value!;
  return beginBarrowChallenge('begin', started).value!;
};
const listed = () => drawSuitableFurnishings('list', challenge(), [2, 3, 4, 5, 6]).value!;

describe('p.125: the Timer counts Foraging and Bartering attempts', () => {
  it('adds 1 for each kind of attempt, and never twice for the same one', () => {
    const searched = resolveBarrowForageAttempt('barrow:attempt:search', listed()).value!;
    const traded = resolveBarrowBarterAttempt('barrow:attempt:trade', searched).value!;
    expect([searched.activeDelve!.timer, traded.activeDelve!.timer]).toEqual([1, 2]);
    expect(resolveBarrowBarterAttempt('barrow:attempt:trade', traded).status).toBe('invalid');
    expect(traded.journalEvents.at(-1)!.text).toBe('Bartering attempt recorded; Timer is now 2.');
  });

  it('leaves the other Delves to their own printed attempts (p.121 names only Foraging)', () => {
    expect(resolveBarrowBarterAttempt('trade', challenge('Many')).status).toBe('invalid');
  });

  it('is under way from the five cards on, and pays by the Timer', () => {
    expect(furnishingsUnderWay(challenge().activeDelve)).toBe(false);
    expect(furnishingsUnderWay(listed().activeDelve)).toBe(true);
    expect(furnishingsUnderWay(null)).toBe(false);
    expect([0, 9, 10, 19, 20].map(suitableFurnishingsReward)).toEqual([
      { trinkets: 10, reputation: 5, days: 1 }, { trinkets: 10, reputation: 5, days: 1 },
      { trinkets: 7, reputation: 0, days: 1 }, { trinkets: 7, reputation: 0, days: 1 }, { trinkets: 1, reputation: 0, days: 2 }
    ]);
  });
});

describe('p.125: cards without a Reagent of that Base Rarity', () => {
  it('knows from the Almanack that A, Q and K name nothing', () => {
    expect([...FURNISHING_RARITIES].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(drawSuitableFurnishings('list', challenge(), [2, 3, 4, 5, 1]).status).toBe('invalid');
    expect(drawSuitableFurnishings('list', challenge(), [2, 3, 4, 5, 13]).status).toBe('invalid');
  });

  it('replaces only the cards named, keeping the others, the order and the Timer', () => {
    const stuck = resolveBarrowForageAttempt('search', listed()).value!;
    const old: BarrowRuntimeState = { ...stuck, activeDelve: { ...stuck.activeDelve!, requiredRarities: [1, 3, 12, 5, 6] } };
    const mended = redrawSuitableFurnishings('again', old, [{ index: 0, card: 7 }, { index: 2, card: 4 }]).value!;
    expect(mended.activeDelve).toMatchObject({ requiredRarities: [7, 3, 4, 5, 6], timer: 1 });
    expect(redrawSuitableFurnishings('again', mended, [{ index: 0, card: 8 }]).status).toBe('invalid');
    expect(redrawSuitableFurnishings('other', old, [{ index: 0, card: 1 }]).status).toBe('invalid');
    expect(redrawSuitableFurnishings('early', challenge(), [{ index: 0, card: 7 }]).status).toBe('invalid');
  });
});

describe('a Challenge that can no longer be finished from here', () => {
  it('lets the player give up Suitable Furnishings with no reward and the two Days of its worst outcome (p.125)', () => {
    const tired = resolveBarrowForageAttempt('search', listed()).value!;
    const left = abandonSuitableFurnishings('leave', tired, '짐을 내려놓고 떠났어요.').value!;
    expect(left).toMatchObject({ activeDelve: null, movementBlocked: false, calendarDays: 2, trinkets: 6, reputation: 15, nextMoveSpeedOverride: null });
    // p.116 takes a Barrow off the Map only when its Delve is completed.
    expect(left.barrows[0].removed).toBe(false);
    expect(abandonSuitableFurnishings('leave', left, '다시').status).toBe('invalid');
    // Not before the Challenge: that is what Fleeing For Safety (p.116) is for.
    const ready = startBarrowDelve({ transactionId: 'start', state: barrowState(), barrowId: 'barrow-1', suit: '♣', journalNote: '들어섰어요.' }).value!;
    expect(abandonSuitableFurnishings('early', ready, '떠났어요.').status).toBe('invalid');
    expect(abandonSuitableFurnishings('other', challenge('Many'), '떠났어요.').status).toBe('invalid');
  });

  it('lets the Timer of the other Challenges run out into their own printed outcome', () => {
    const inside = waitOutBarrowDelve('wait', challenge('Many')).value!;
    expect(inside).toMatchObject({ activeDelve: null, movementBlocked: false, calendarDays: 1 });
    const begun = challenge('Many');
    const as = (delveId: 'uneasy-sleep' | 'bellies-of-many' | 'potent-poison', timer: number) => waitOutBarrowDelve('wait', { ...begun, activeDelve: { ...begun.activeDelve!, delveId, timer } });
    expect(as('uneasy-sleep', 3).value).toMatchObject({ activeDelve: null, pursuit: { headStart: 2, minimumPaths: 3 } });
    expect(as('bellies-of-many', 9).value).toMatchObject({ activeDelve: null, calendarDays: 2 });
    expect(as('potent-poison', 4).value!.activeDelve).toMatchObject({ timer: 0, currentStep: 'challenge' });
    expect(as('potent-poison', 0).status).toBe('invalid');
    expect(waitOutBarrowDelve('wait', listed()).status).toBe('invalid');
  });
});

const graph: Record<string, BarterMapNode> = {
  wild: { id: 'wild', region: 'Forest', locationType: 'Wilds', neighbors: ['town'] },
  town: { id: 'town', region: 'Forest', locationType: 'Settlement', neighbors: ['wild'] },
  far: { id: 'far', region: 'Forest', locationType: 'Settlement', neighbors: ['town'] }
};
const reagent = REAGENTS.find(row => row.type !== 'TITAN' && row.baseRarity === 5)!;
const nobody: BarterRuntimeState = { inventory: [], patient: null, reputation: 15, trinkets: 30, attemptHistory: {}, pendingBarter: null, journalEvents: [], appliedTransactionIds: [] };
const run = delveRunId(listed().activeDelve!);
const start = (state = nobody, more: Partial<Parameters<typeof resolveBarterStart>[0]> = {}) => resolveBarterStart({
  transactionId: 'barter:1', state, patientId: '', delveRunId: run, targetReagentId: reagent.id, preparationId: reagent.preparations[0].id,
  currentLocationId: 'wild', locationId: 'town', season: 'Spring', graph, ...more
});
const offered = (value: number) => {
  const met = resolveBarterEncounter({ transactionId: 'social', state: start().value!, card: { value: 5, suit: '♥' }, encounter: SOCIAL_ENCOUNTERS[0], manualConfirmed: true }).value!;
  return resolveBarterOffer({ transactionId: 'offer', state: { ...met, pendingBarter: { ...met.pendingBarter!, calculatedBR: 6 } }, card: { value, suit: '♦' } }).value!;
};

describe('p.34: Bartering for a Delve that has no Patient', () => {
  it('needs somebody or something to barter for', () => {
    expect(start(nobody, { delveRunId: undefined }).status).toBe('invalid');
    expect(start().value!.pendingBarter).toMatchObject({ delveRunId: run, status: 'awaiting-social' });
  });

  it('keeps the printed places and number of attempts', () => {
    expect(start(nobody, { locationId: 'far' }).status).toBe('invalid');
    const again = { ...start().value!, pendingBarter: null };
    expect(start(again, { transactionId: 'barter:2' }).status).toBe('invalid');
    expect(start(again, { transactionId: 'barter:2', delveRunId: 'another-delve' }).status).toBe('resolved');
  });

  it('is one finished attempt whether it is won, paid for or given up', () => {
    const over = (before: BarterRuntimeState, after: BarterRuntimeState) => barterAttemptOver(before.pendingBarter, after.pendingBarter);
    const met = start().value!;
    const won = offered(9);
    expect(won.inventory).toHaveLength(1);
    expect(over(met, won)).toBe('barter:1');
    const short = offered(2);
    expect(over(met, short)).toBeNull();
    const paid = resolveBarterPayment({ transactionId: 'pay', state: short, payment: { trinkets: 4, reputation: 0 } }).value!;
    const left = resolveBarterLeave({ transactionId: 'leave', state: short }).value!;
    expect([over(short, paid), over(short, left)]).toEqual(['barter:1', 'barter:1']);
    expect([over(paid, paid), over(left, left)]).toEqual([null, null]);
    expect(left.inventory).toHaveLength(0);
    expect(left.journalEvents.at(-1)!.text).toBe('The offer was declined.');
  });
});

describe('the save', () => {
  const saved = (pendingBarter: unknown, activeDelve: unknown = listed().activeDelve) => migrateSavedRulesState(JSON.parse(JSON.stringify({
    schemaVersion: CURRENT_SCHEMA_VERSION, patients: [], activePatientId: null, bag: [], activeDelve, pendingBarter
  }))).pendingBarter;

  it('opens a trade for the Delve where it was left', () => {
    expect(saved(offered(2).pendingBarter)).toMatchObject({ delveRunId: run, status: 'awaiting-payment', paymentRequired: 4 });
  });

  it('lets go of a trade whose Delve is gone, as it does for a Patient who is gone', () => {
    expect(saved(offered(2).pendingBarter, null)).toBeNull();
    expect(saved({ ...offered(2).pendingBarter, delveRunId: undefined })).toBeNull();
  });
});
