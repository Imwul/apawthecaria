import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { appFunction } from './appFunctionTestkit';
import FurnishingsNeeds from './components/FurnishingsNeeds';
import { delveTimeStory } from './foragingScene';
import { barterMayGoOn, furnishingsOutlook, furnishingsRewardWords, furnishingsWanted } from './furnishings';
import { barterAttemptOver } from './rules/barterEngine';
import type { BarrowDelveState } from './rules/barrowEngine';

const delve = { delveId: 'suitable-furnishings', barrowId: 'b', currentStep: 'challenge', requiredRarities: [5, 3, 5, 7, 9], journalEntries: ['run-1'], timer: 9 } as unknown as BarrowDelveState;

describe('Suitable Furnishings (p.125) on the page', () => {
  it('uses one piece in the Bag for one card, the earliest it fits', () => {
    expect(furnishingsWanted([5, 3, 5, 7, 9], [5, 9]).filter(row => row.inBag).map(row => row.place)).toEqual([1, 5]);
    expect(furnishingsWanted([5, 3, 5, 7, 9], [5, 5]).filter(row => row.inBag).map(row => row.place)).toEqual([1, 3]);
  });

  it('says before choosing how long it took, what it pays now and when that drops', () => {
    expect([0, 9, 10, 19, 20].map(furnishingsRewardWords)).toEqual(['장신구 10개, 길드 명성 5', '장신구 10개, 길드 명성 5', '장신구 7개', '장신구 7개', '장신구 1개']);
    expect(furnishingsOutlook(3)).toContain('7시간을 더 쓰면 장신구 7개');
    expect(furnishingsOutlook(15)).toContain('5시간을 더 쓰면 장신구 1개');
    const strip = renderToStaticMarkup(createElement(FurnishingsNeeds, { wanted: furnishingsWanted(delve.requiredRarities, [5]), timer: 3 }));
    expect(strip).toContain('지난 시간 3시간');
    expect(strip).toContain('지금 건네면 장신구 10개, 길드 명성 5');
    expect(strip.match(/가방에 있음/g)).toHaveLength(1);
  });

  it('tells after an attempt what it cost', () => {
    expect(delveTimeStory(delve, { ...delve, timer: 10 })).toEqual(['1시간을 써서 모두 10시간이 지났어요. 지금 다섯 가지를 건네면 장신구 7개를 받아요.']);
  });
});

describe('a trade without a Patient', () => {
  const trade = (more: object) => ({ pendingBarter: { patientId: '', delveRunId: 'run-1' }, activeDelve: delve, patients: [], ...more });

  it('goes on while its own Delve is under way', () => {
    expect(barterMayGoOn(trade({}), () => true)).toBe(true);
    expect(barterMayGoOn(trade({ activeDelve: null }), () => true)).toBe(false);
    expect(barterMayGoOn(trade({ activeDelve: { ...delve, journalEntries: ['run-2'] } }), () => true)).toBe(false);
  });

  it('needs the Patient it was made for otherwise', () => {
    const forPatient = trade({ pendingBarter: { patientId: 'p' }, patients: [{ id: 'p' }] });
    expect(barterMayGoOn(forPatient, () => true)).toBe(true);
    expect(barterMayGoOn(forPatient, () => false)).toBe(false);
  });

  it('is counted once, at the step that ends it, and touches no Patient', () => {
    const count = vi.fn((s: object) => ({ ...s, counted: true }));
    const apply = appFunction<(s: object, runtime: object) => { counted?: boolean; patients: object[] }>('applyBarterRuntime', {
      barterAttemptOver, countDelveBarter: count, fromEngineInventory: (rows: unknown) => rows, rememberCustomReagents: (rows: unknown) => rows,
      replacePatient: () => { throw new Error('nobody is in care'); }, resizeTrinkets: (rows: unknown) => rows, appendEngineJournals: (rows: unknown) => rows
    });
    const step = (from: string | null, to: string) => apply(
      { patients: [], pendingBarter: from && { barterId: 'x', status: from } },
      { patient: null, inventory: [], attemptHistory: {}, pendingBarter: { barterId: 'x', status: to } }
    );
    expect(['manual-social', 'awaiting-second-card', 'awaiting-payment'].map(to => step('awaiting-social', to).counted)).toEqual([undefined, undefined, undefined]);
    expect(count).not.toHaveBeenCalled();
    expect([step('awaiting-second-card', 'completed'), step('awaiting-payment', 'completed'), step('awaiting-payment', 'abandoned')].map(row => row.counted)).toEqual([true, true, true]);
    expect(step('completed', 'completed').counted).toBeUndefined();
    expect(count).toHaveBeenCalledTimes(3);
  });
});
