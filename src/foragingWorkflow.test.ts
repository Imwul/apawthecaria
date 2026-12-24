import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';
import { REAGENTS, isPartLocatable, resolveScrounge, type LeaveRuntimeState } from './rules';
import { formatReagentName } from './foragingInventoryPresentation';
import { foragePartOf, type ForageBasket, type ForageRow } from './foragingScene';

describe('foraging workflow order', () => {
  it('lets the app draw every card and tells everything inside the window', () => {
    for (const name of ['executeForageDraw', 'handleScroungeForage', 'openGuaranteedScrounge', 'takeForageParts', 'prepareForageEncounter', 'resolveForageP1Patch']) {
      const source = partOf(name);
      expect(source, name).not.toMatch(/CardDrawSlot|showAlert|askWindowConfirm|window\.(confirm|prompt|alert)/);
    }
    // Nor does anything on the way to a cure.
    for (const name of ['meetPatient', 'answerArrival', 'finishArrival', 'openRemedy', 'giveRemedy', 'finishRemedy', 'prepareSendAway', 'handleFinishScrounging', 'handleSellOddment', 'handleKnitProject', 'handleStandIn']) {
      const source = name === 'openRemedy' ? appSource.slice(appSource.indexOf('function openRemedy('), appSource.indexOf('const openReadyRemedy')) : partOf(name);
      expect(source, name).not.toMatch(/CardDrawSlot|showAlert|requestControlledPrompt|askWindowConfirm|window\.(confirm|prompt|alert)/);
    }
  });

  it('turns the card before anything is asked, and never draws while something else is unfinished', async () => {
    const drawPlayingCard = vi.fn(() => ({ value: 6, suit: '♥' }));
    const blocked = { state: {}, drawPlayingCard, updateState: vi.fn(), requestControlledPrompt: vi.fn(), openForageCard: vi.fn() };
    await appFunction<(region: string, relation: string, source: string) => Promise<void>>('executeForageDraw', {
      ...blocked, newAcquisitionBlocked: true, forageHereBlockReason: () => ''
    })('Forest', 'adjacent', 'standard');
    await appFunction<(region: string, relation: string, source: string) => Promise<void>>('executeForageDraw', {
      ...blocked, newAcquisitionBlocked: false, forageHereBlockReason: () => '정착지와 도시 안에서는 채집할 수 없어요'
    })('Forest', 'current', 'standard');
    expect(drawPlayingCard).not.toHaveBeenCalled();
    expect(blocked.updateState).not.toHaveBeenCalled();
    const source = partOf('executeForageDraw');
    expect(source.indexOf('drawForageCard(')).toBeGreaterThan(-1);
    expect(source.indexOf('drawForageCard(')).toBeLessThan(source.indexOf('requestControlledPrompt('));
  });

  it('turns the same card for a result however often it is worked out again', () => {
    let drawn = 0;
    const turn = appFunction<(key: string) => { value: number }>('turnForageCard', {
      forageTurnedCards: new Map(), drawPlayingCard: () => ({ value: ++drawn, suit: '♣' })
    });
    expect([turn('a'), turn('a'), turn('b'), turn('a')].map(card => card.value)).toEqual([1, 1, 2, 1]);
  });

  const scrounge = (relation: 'current' | 'adjacent') => {
    const state = { patients: [{ id: 'p', reagentsGathered: ['reagent-old'] }], activePatientId: 'p', here: 'forest-1' };
    const saved: Array<(current: typeof state) => Record<string, unknown>> = [];
    const openings: Array<{ find: { rows: ForageRow[]; hours: number; onTake: (row: ForageRow, basket: ForageBasket) => void }; onLeave: () => void }> = [];
    const checkReagentGatherForGoal = vi.fn(() => ({ nextGoalCounter: 3, nextChecklist: ['Bog'] }));
    const recordCanonicalJourneyEvent = vi.fn((_state: unknown, event: unknown) => ({ events: [event] }));
    const runtime: LeaveRuntimeState = {
      patient: { id: 'p', timers: [{ id: 't', ailmentInstanceId: 'a', current: 6, maximum: 6, status: 'active' }], ailments: [] },
      currentRegion: 'Forest', adjacentRegions: ['Bog'], inventory: [], appliedTransactionIds: [], journalEvents: [], pendingObligation: null
    } as unknown as LeaveRuntimeState;
    const resolve = vi.fn(resolveScrounge);
    const endForage = vi.fn();
    appFunction<(region: string, relation: string) => void>('openGuaranteedScrounge', {
      state, newAcquisitionBlocked: false, REAGENTS, isPartLocatable, forageExclusionOf: () => () => false, foragePartOf, formatReagentName,
      placeWithSeason: () => '봄의 숲', forageNeedsOf: () => [], usableToolIdsFor: () => [],
      forageCard: (opening: typeof openings[number]) => openings.push(opening), endForage, openForageCard: vi.fn(),
      createClientTransaction: () => ({ id: 'scrounge:guaranteed:1' }), resolveScrounge: resolve,
      toLeaveRuntime: () => runtime, applyLeaveRuntime: (current: typeof state) => current, sceneProblem: String,
      checkReagentGatherForGoal, recordCanonicalJourneyEvent, resolveCurrentMapLocationKey: () => 'forest-1',
      forageChanges: () => ['가방에 넣었어요.'], updateState: (recipe: typeof saved[number]) => saved.push(recipe)
    })(relation === 'adjacent' ? 'Bog' : 'Forest', relation);
    return { state, saved, opening: openings[0], resolve, endForage, checkReagentGatherForGoal, recordCanonicalJourneyEvent };
  };

  it('offers only Parts of Potency 2 or lower for guaranteed Scrounging, and changes nothing until one is taken', () => {
    const { opening, saved } = scrounge('current');
    expect(opening.find.hours).toBe(3);
    expect(opening.find.rows.length).toBeGreaterThan(0);
    for (const row of opening.find.rows) for (const part of row.parts) {
      const strongest = Math.max(0, ...[...part.needed, ...part.others].filter(tag => !['FAIR', 'FOUL'].includes(tag.tag)).map(tag => tag.value));
      expect(strongest, part.id).toBeLessThanOrEqual(2);
    }
    opening.onLeave();
    expect(saved).toEqual([]);
  });

  it('records guaranteed Scrounging in the Journey goal and the Patient record, in the Region it came from', () => {
    const { state, opening, saved, resolve, endForage, checkReagentGatherForGoal, recordCanonicalJourneyEvent } = scrounge('adjacent');
    expect(opening.find.hours).toBe(4);
    const row = opening.find.rows[0];
    opening.find.onTake(row, { reagentId: row.reagentId, parts: { [row.parts[0].id]: 1 } });
    expect(resolve.mock.results[0].value.status).toBe('resolved');
    expect(saved).toHaveLength(1);
    expect(saved[0](state)).toMatchObject({
      journeyGoalCounter: 3, journeyGoalChecklist: ['Bog'],
      patients: [{ id: 'p', reagentsGathered: ['reagent-old', row.reagentId] }]
    });
    expect(checkReagentGatherForGoal).toHaveBeenCalledWith(expect.anything(), REAGENTS.find(reagent => reagent.id === row.reagentId)!.canonicalName, 'Bog');
    expect(recordCanonicalJourneyEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ type: 'forage', reagentId: row.reagentId, region: 'Bog' }));
    expect(endForage).toHaveBeenCalledWith(expect.any(String), [], ['4시간을 들여 찬찬히 찾았어요.', '가방에 넣었어요.']);
  });

  it('uses the canonical Korean region name in every player-facing foraging hint', () => {
    expect(appSource).not.toContain('Titan 유적');
  });

  it('judges what is still missing by the whole prescription', () => {
    expect(appSource).toContain('canTreatAilmentWithInventory(');
    expect(appSource).not.toContain("treatmentRequirementRows.some(row => row.state === 'missing')");
  });

  it('scopes replacement acquisition to the patient and clears it at terminal patient actions', () => {
    const looking = { patientId: 'p', ailmentInstanceId: 'a', name: '안개버섯' };
    const shown = (treatmentPatient: object | null, treatmentAilment: object | null) =>
      appFunction('alternativeAcquisition', { state: { pendingAlternativeAcquisition: looking }, treatmentPatient, treatmentAilment });
    expect(shown({ id: 'p' }, { id: 'a' })).toBe(looking);
    expect(shown({ id: 'p' }, { id: 'other' })).toBeNull();
    expect(shown({ id: 'someone-else' }, { id: 'a' })).toBeNull();
    for (const end of ['selectAilment', 'settleTreatment', 'sendPatientAway']) expect(partOf(end), end).toContain('pendingAlternativeAcquisition: null');
  });
});
