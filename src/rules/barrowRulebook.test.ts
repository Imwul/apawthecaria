import { describe, expect, it } from 'vitest';
import { delveClockNote, delveFinishedBy, delvePartHelps, delvePartsOf } from '../barrowParts';
import {
  collapsedEntrancePointBonus, drawCollapsedEntranceCard, resolveBarrowForageAttempt, resolvePotentPoison, submitBarrowRemedy,
  type BarrowDelveState, type BarrowRuntimeState, type DelveItemSelection
} from './barrowEngine';
import { REAGENT_BY_ID } from './data/reagents';
import type { EngineInventoryItem } from './gameplay';

const part = (id: string, reagentId: string, preparationId: string, more: Partial<EngineInventoryItem> = {}): EngineInventoryItem => ({
  id, name: reagentId, type: 'reagent', weight: 0, canonicalReagentId: reagentId, preparationId, usesRemaining: 1, ...more
});
const pick = (item: EngineInventoryItem): DelveItemSelection =>
  ({ itemId: item.id, reagentId: item.canonicalReagentId!, preparationId: item.preparationId!, sourceTransactionId: 'test' });
const inDelve = (delveId: BarrowDelveState['delveId'], inventory: EngineInventoryItem[], more: Partial<BarrowDelveState> = {}): BarrowRuntimeState => ({
  currentLocationId: 'barrow', calendarDays: 0, reputation: 0, trinkets: 0, carry: 4, speed: 3, inventory, companions: [],
  graph: {
    barrow: { id: 'barrow', name: 'Barrow', region: 'Forest', locationType: 'Behemoth Barrow', edges: [{ to: 'road', kind: 'path' }] },
    road: { id: 'road', name: 'Road', region: 'Forest', locationType: 'Wilds', edges: [{ to: 'barrow', kind: 'path' }] }
  },
  barrows: [{ id: 'b', name: 'Barrow', behemothClass: 'Towering', locationId: 'barrow', removed: false }],
  activeDelve: {
    delveId, barrowId: 'b', sourcePage: 118, currentStep: 'challenge', challengeSuit: '♥', cards: [], requirements: [], selectedItems: [],
    timer: 0, progress: 0, unresolvedChoices: [], mandatoryEffects: [], reward: { trinkets: 0, reputation: 0 }, failure: null,
    fleeState: { available: false, costDays: 1, nextMoveSpeed: 1 }, appliedEffectIds: [], removedFromMap: false, journalEntries: ['j'],
    requiredRarities: [], ailmentId: null, ...more
  },
  movementBlocked: true, needsLocalHelp: false, nextMoveSpeedOverride: null, pursuit: null, journeyEnded: false,
  appliedTransactionIds: [], journalEvents: []
});

const strongest = (tag: string) => [...REAGENT_BY_ID.values()].flatMap(reagent => reagent.preparations.map(row => ({
  reagent, row, value: row.tags.filter(value => value.tag === tag).reduce((sum, value) => sum + value.value, 0)
}))).sort((left, right) => right.value - left.value)[0];

const sleepy = strongest('SLEEP');
const needed = Math.ceil(6 / sleepy.value);

describe('what a Barrow takes out of the Bag', () => {
  it('uses up only as many of a stack as were handed over (p.118)', () => {
    const stack = part('stack', sleepy.reagent.id, sleepy.row.id, { quantity: needed + 2, usesRemaining: sleepy.row.uses });
    const result = submitBarrowRemedy({
      transactionId: 't', state: inDelve('uneasy-sleep', [stack], { timer: 3 }), moveTargetId: 'road', journalNote: '향',
      selections: Array.from({ length: needed }, () => pick(stack))
    });
    expect(result.messages).toEqual([]);
    expect(result.value!.inventory[0].quantity).toBe(2);
  });

  it('never counts more of a stack than there is', () => {
    const stack = part('stack', sleepy.reagent.id, sleepy.row.id, { quantity: 1 });
    const selections = Array.from({ length: needed + 1 }, () => pick(stack));
    expect(submitBarrowRemedy({ transactionId: 't', state: inDelve('uneasy-sleep', [stack], { timer: 3 }), moveTargetId: 'road', journalNote: '향', selections }).status).toBe('invalid');
  });

  it('shows every piece of a stack as a Part of its own', () => {
    const rows = delvePartsOf([{ id: 'stack', name: 'x', type: 'reagent', canonicalReagentId: sleepy.reagent.id, preparationId: sleepy.row.id, qty: 3 }]);
    expect(rows.map(row => row.itemId)).toEqual(['stack', 'stack', 'stack']);
    expect(new Set(rows.map(row => row.id)).size).toBe(3);
  });
});

describe('Potent Poison names the Part, not just the Reagent (p.122)', () => {
  const sloes = part('sloes', 'reagent-blackthorn', 'blackthorn-sloes-cooked-2');
  const thorns = part('thorns', 'reagent-blackthorn', 'blackthorn-thorns-ground-and-brewed-3');
  const strike = (item: EngineInventoryItem, card = 7) => resolvePotentPoison({
    transactionId: 't', state: inDelve('potent-poison', [item]), selections: [pick(item)], card, journalNote: '독'
  });

  it('counts Sloes and refuses Thorns', () => {
    expect(strike(sloes).value!.trinkets).toBe(5);
    expect(strike(thorns).status).toBe('invalid');
    const [asSloes, asThorns] = delvePartsOf([{ ...sloes }, { ...thorns }]);
    expect(delvePartHelps('potent-poison', asSloes)).toBe(true);
    expect(delvePartHelps('potent-poison', asThorns)).toBe(false);
  });

  it('is brewed from what was handed over, whoever wins', () => {
    expect(strike(sloes, 1).value!.inventory).toEqual([]);
  });
});

describe('Collapsed Entrance (p.119)', () => {
  const sickle = { instanceId: 'k', toolId: 'belt-knife', upgradeId: 'silver-sickle', broken: false, consumed: false, appliedEffectIds: [], charges: null };

  it('adds the bonus of the Silver Sickle to each card', () => {
    const bonus = collapsedEntrancePointBonus([sickle] as never, []);
    expect(bonus).toBe(1);
    expect(drawCollapsedEntranceCard('t', inDelve('collapsed-entrance', []), 7, bonus).value!.activeDelve!.progress).toBe(8);
  });

  it('gives nothing for a plain or broken Tool', () => {
    expect(collapsedEntrancePointBonus([{ ...sickle, upgradeId: null }, { ...sickle, broken: true }] as never, [])).toBe(0);
  });
});

describe('what a search takes from a Barrow Timer (p.33, p.118-125)', () => {
  const [piece] = delvePartsOf([{ id: 'a', name: 'x', type: 'reagent', canonicalReagentId: sleepy.reagent.id, preparationId: sleepy.row.id }]);
  const after = (delveId: Parameters<typeof inDelve>[0], timer: number, hours: number) =>
    resolveBarrowForageAttempt('search', inDelve(delveId, [], { timer }), hours).value!;

  it('takes an hour for every Part after the first where the Timer runs down like a Patient\'s', () => {
    expect(after('uneasy-sleep', 4, 3).activeDelve?.timer).toBe(1);
    expect(after('bellies-of-many', 12, 2).activeDelve?.timer).toBe(10);
    expect(after('potent-poison', 4, 6).activeDelve?.timer).toBe(0);
  });

  it('ends the Challenge when the extra hours use the Timer up', () => {
    expect(after('uneasy-sleep', 2, 2)).toMatchObject({ activeDelve: null, pursuit: { headStart: 2 } });
    expect(after('bellies-of-many', 3, 5).activeDelve).toBeNull();
  });

  it('adds 1 for an attempt, however much was gathered, where attempts are counted (p.121, p.125)', () => {
    expect(after('inside-job', 3, 4).activeDelve?.timer).toBe(4);
    expect(after('suitable-furnishings', 3, 4).activeDelve?.timer).toBe(4);
  });

  it('checks the Bags before any hour passes: the search that finishes the Remedy costs none (p.33)', () => {
    const enough = Array.from({ length: needed }, () => piece);
    expect(delveFinishedBy('uneasy-sleep', enough.slice(1), enough)).toBe(true);
    expect(delveFinishedBy('uneasy-sleep', enough, [...enough, piece])).toBe(false);
    expect(delveFinishedBy('uneasy-sleep', [], enough.slice(1))).toBe(false);
    expect(delveFinishedBy('potent-poison', [], enough)).toBe(false);
    expect(delveFinishedBy('inside-job', [], [])).toBe(false);
    expect(after('uneasy-sleep', 1, 0).activeDelve?.timer).toBe(1);
  });

  it('says before the Parts are taken what they do to the Timer', () => {
    expect(delveClockNote({ delveId: 'uneasy-sleep', timer: 4 }, 2, [], [])).toBe('');
    expect(delveClockNote({ delveId: 'uneasy-sleep', timer: 2 }, 2, [], [])).toBe('고분 타이머가 다 돼요');
    expect(delveClockNote({ delveId: 'uneasy-sleep', timer: 2 }, 2, [], Array.from({ length: needed }, () => piece))).toBe('재료가 다 모여서 고분 타이머는 그대로예요');
    expect(delveClockNote({ delveId: 'inside-job', timer: 9 }, 2, [], [])).toBe('');
  });
});
