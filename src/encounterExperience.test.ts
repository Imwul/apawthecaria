// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import * as ts from 'typescript';
import { appFunction } from './appFunctionTestkit';
import {
  hasPendingManualForagingCheckpoint,
  isAwaitingImmediateRemedy
} from './foragingRecovery';
import {
  isAwaitingImmediateRemedy as isAwaitingImmediateRemedyCheckpoint,
  releaseImmediateRemedyCheckpoint,
  withImmediateRemedyCheckpoint,
  type ImmediateRemedyCheckpointState
} from './rules/immediateRemedyEngine';
import type { ManualEffectDraft, PendingForagingState } from './rules';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');

interface AcquisitionGuardState {
  pendingForaging: PendingForagingState | null;
  pendingBarter: (ImmediateRemedyCheckpointState & { status: string }) | null;
  pendingTreatmentReward: object | null;
  manualEffectQueue: ManualEffectDraft[];
}

/** Run the actual App guard initializers, so a new acquisition gate cannot
 * silently be dropped while this test continues to verify a copied condition. */
const acquisitionGuardNames = [
  'awaitingForagingImmediateRemedy', 'awaitingBarterImmediateRemedy',
  'awaitingImmediateRemedy', 'awaitingManualForaging', 'awaitingTreatmentReward',
  'acquisitionInProgress', 'acquisitionCheckpointBlocked', 'newAcquisitionBlocked'
] as const;
const appSyntax = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const guardInitializers = new Map<string, ts.Expression>();
const collectGuardInitializers = (node: ts.Node) => {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)
    && acquisitionGuardNames.some(name => name === node.name.getText(appSyntax)) && node.initializer) {
    guardInitializers.set(node.name.text, node.initializer);
  }
  ts.forEachChild(node, collectGuardInitializers);
};
collectGuardInitializers(appSyntax);
const guardJavascript = ts.transpileModule(acquisitionGuardNames.map(name => {
  const initializer = guardInitializers.get(name);
  if (!initializer) throw new Error(`App acquisition guard ${name} was not found`);
  return `const ${name} = ${initializer.getText(appSyntax)};`;
}).join('\n'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
const evaluateAcquisitionGuards = new Function(
  'state', 'isAwaitingImmediateRemedy', 'isAwaitingImmediateRemedyCheckpoint',
  'hasPendingManualForagingCheckpoint',
  `${guardJavascript}\nreturn { ${acquisitionGuardNames.join(', ')} };`
) as (...bindings: unknown[]) => Record<typeof acquisitionGuardNames[number], boolean>;
const runAcquisitionGuards = (state: AcquisitionGuardState) => evaluateAcquisitionGuards(
  state, isAwaitingImmediateRemedy, isAwaitingImmediateRemedyCheckpoint,
  (current: AcquisitionGuardState) => hasPendingManualForagingCheckpoint(current.pendingForaging, current.manualEffectQueue)
);
const emptyAcquisitionState = (): AcquisitionGuardState => ({
  pendingForaging: null, pendingBarter: null, pendingTreatmentReward: null, manualEffectQueue: []
});
const forageTransaction = (phase: PendingForagingState['phase']): PendingForagingState => ({
  transactionId: 'persisted-forage', region: 'Forest', locationRelation: 'current',
  card: { value: 6, suit: '♥' }, timerCostAfterEncounter: 1, encounterId: null, phase
});

const executeAppInitializer = (name: string, bindings: Record<string, unknown>) => {
  let initializer: ts.Expression | undefined;
  const find = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) initializer = node.initializer;
    ts.forEachChild(node, find);
  };
  find(appSyntax);
  if (!initializer) throw new Error(`App initializer ${name} was not found`);
  const javascript = ts.transpileModule(`const result = ${initializer.getText(appSyntax)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
  }).outputText;
  return new Function(...Object.keys(bindings), `${javascript}\nreturn result;`)(...Object.values(bindings));
};

describe('encounter player-experience guards', () => {
  it('uses scene summaries in travel, barter/social, and forage journals instead of generic button labels', () => {
    // Travel, social and foraging scenes share one sentence builder.
    expect(appSource.match(/encounterOutcomeSummary\(/g)).toHaveLength(1);
    expect(appSource.match(/sceneOutcomeText\(/g)).toHaveLength(3);
  });

  it('waits for account bootstrap before opening an editable campaign', () => {
    expect(appSource).toContain('const [cloudBootstrapComplete, setCloudBootstrapComplete]');
    expect(appSource).toContain('if (loading || !cloudBootstrapComplete || !state)');
    expect(appSource).toContain('if (loading || !cloudBootstrapComplete || !state || initialSetupRouted.current) return;');
  });

  it('never holds an encounter back until a memory is written', () => {
    expect(appSource).not.toContain('말하거나 그림으로 장면을 떠올렸습니다');
    expect(appSource).not.toContain('journalAcknowledged: false');
  });

  it('defers rather than resolves an encounter when the player chooses to continue later', () => {
    expect(appSource).toContain('setDeferredEncounterId(travelScene.transactionId)');
    // Both halves of a search: the finds and the Encounter after them.
    expect(appSource.match(/setDeferredForageEncounterId\(forageScene\.transactionId\)/g)).toHaveLength(2);
    expect(appSource).toContain('onResumeForage={() => setDeferredForageEncounterId(null)}');
  });

  it('distinguishes a Settlement social encounter from a Wilds travel encounter', () => {
    expect(appSource).toContain("kind={travelEncounter.encounterType === 'social' ? '사교 조우' : '여정 조우'}");
  });

  it('says why a bear cannot be paid with what the bag does not hold', () => {
    const problem = executeAppInitializer('scurryChoiceProblem', {}) as (state: object, encounter: object, choice: string) => string;
    const bear = { id: 'foraging-forest-bear-scurry' };
    const poor = { activeAilment: { foragingPoints: 2 }, bag: [] };
    const rich = { activeAilment: { foragingPoints: 3 }, bag: [{ type: 'reagent' }] };
    expect(problem(poor, bear, 'lose-foraging-points')).toContain('현재 2');
    expect(problem(poor, bear, 'lose-reagent')).not.toBe('');
    expect(problem(poor, bear, 'nothing-to-lose')).toBe('');
    expect(problem(rich, bear, 'lose-foraging-points')).toBe('');
    expect(problem(rich, bear, 'lose-reagent')).toBe('');
    expect(problem(rich, bear, 'nothing-to-lose')).not.toBe('');
    expect(problem(poor, { id: 'foraging-forest-3' }, 'lose-reagent')).toBe('');
  });

  it('edits the identity attached to an encounter Patient without overwriting the original local Patient', () => {
    const renamePatient = executeAppInitializer('renamePatient', { localizeCharacterDescriptor: String, patientImpressionLabel: () => '' }) as
      (state: object, patientId: string, ailmentId: string, name: string, species: string) => object;
    const local = { id: 'a', specialState: {} };
    const state = {
      activePatientId: 'p', activeAilment: { patientName: '나그네', species: '매' }, journals: [], patientArchive: [{ patientId: 'p', patientName: '보리' }],
      patients: [{ id: 'p', name: '보리', species: '두더지', ailments: [local, { id: 'b', specialState: { encounterPatientName: '나그네', encounterPatientSpecies: '매' } }] }]
    };
    expect(renamePatient(state, 'p', 'b', '솔개', '솔개')).toEqual({
      ...state, activeAilment: { patientName: '솔개', species: '솔개' },
      patients: [{ ...state.patients[0], ailments: [local, { id: 'b', specialState: { encounterPatientName: '솔개', encounterPatientSpecies: '솔개' } }] }]
    });
  });

  it('takes a find back to the moment before it went in the Bag, and keeps the card that was drawn', () => {
    const before = { bag: [], pendingForaging: { ...forageTransaction('choose-reagent') } };
    const after = { bag: ['nettles'], pendingForaging: { ...forageTransaction('encounter') } };
    const forageTaken = new Map<string, { before: typeof before | null }>([['persisted-forage', { before }]]);
    let state: object = after;
    const undo = executeAppInitializer('undoForageTaking', {
      forageTaken, closeControlledPrompt: vi.fn(), setSceneMessage: vi.fn(), updateState: (recipe: (current: object) => object) => { state = recipe(state); }
    }) as (transactionId: string) => void;
    undo('persisted-forage');
    expect(state).toBe(before);
    // Once, and only while nothing else has answered.
    state = after;
    undo('persisted-forage');
    forageTaken.set('persisted-forage', { before: null });
    undo('persisted-forage');
    expect(state).toBe(after);
  });

  it('finishes manual forage effects before applying the p.33 Remedy or Timer checkpoint', () => {
    expect(appSource.match(/resolveForagingPostEncounterCheckpoint\(\{/g)).toHaveLength(2);
    expect(appSource.match(/pendingForagingAfterEncounterCheckpoint\(/g)).toHaveLength(2);
    expect(appSource.match(/settleExpiredPatientAfterTimer\(/g)?.length || 0).toBeGreaterThanOrEqual(5);
    expect(appSource).toContain('!queue.some(row => manualForagingCheckpointMatchesDraft(next.pendingForaging, row))');
    expect(appSource).toContain('manualEffectPending: Boolean(manualDraft)');
    expect(appSource).toContain('manualEffectPending: false');
  });

  it('keeps p.33/p.35 immediate Remedy as a persisted gate until the exact matching treatment commits', () => {
    expect(appSource).toContain('const awaitingForagingImmediateRemedy = isAwaitingImmediateRemedy(state.pendingForaging);');
    expect(appSource).toContain('const awaitingBarterImmediateRemedy = isAwaitingImmediateRemedyCheckpoint(state.pendingBarter);');
    expect(appSource).toContain('const acquisitionCheckpointBlocked = awaitingImmediateRemedy || awaitingManualForaging || awaitingTreatmentReward;');
    expect(appSource).toContain('pendingForaging: pendingForagingAfterEncounterCheckpoint(pending, foragingCheckpoint)');
    expect(appSource).toContain('pendingForaging: pendingForagingAfterEncounterCheckpoint(foragePending, foragingCheckpoint)');
    expect(appSource).toContain('pendingForaging: releaseImmediateRemedyCheckpointRule(s.pendingForaging, nextPatient.id, ailment.id)');
    expect(appSource).toContain('pendingBarter: releaseImmediateRemedyCheckpointRule(s.pendingBarter, nextPatient.id, ailment.id)');
    expect(appSource).toContain('if (hasAcquisitionCheckpoint(state))');
    expect(appSource).toContain("const forageStop = newAcquisitionBlocked ? newAcquisitionBlockingMessage : '';");
    expect(appSource).toContain('const canBarter = !acquisitionCheckpointBlocked');
    expect(appSource).toContain('채집에 든 시간이 흐르기 전에 지금 치료제를 지을 수 있어요.');
  });

  it('prevents a new forage from replacing every unfinished forage or barter transaction', () => {
    expect(runAcquisitionGuards(emptyAcquisitionState()).newAcquisitionBlocked).toBe(false);
    for (const phase of ['choose-reagent', 'encounter', 'timer'] as const) {
      const guards = runAcquisitionGuards({ ...emptyAcquisitionState(), pendingForaging: forageTransaction(phase) });
      expect(guards.acquisitionCheckpointBlocked, phase).toBe(false);
      expect(guards.acquisitionInProgress, phase).toBe(true);
      expect(guards.newAcquisitionBlocked, phase).toBe(true);
    }
    for (const status of ['manual-social', 'awaiting-second-card', 'awaiting-payment']) {
      const guards = runAcquisitionGuards({ ...emptyAcquisitionState(), pendingBarter: { status } });
      expect(guards.acquisitionCheckpointBlocked, status).toBe(false);
      expect(guards.acquisitionInProgress, status).toBe(true);
      expect(guards.newAcquisitionBlocked, status).toBe(true);
    }
    for (const status of ['completed', 'abandoned']) {
      expect(runAcquisitionGuards({ ...emptyAcquisitionState(), pendingBarter: { status } }).newAcquisitionBlocked, status).toBe(false);
    }
    expect(runAcquisitionGuards({ ...emptyAcquisitionState(), pendingTreatmentReward: {} }).newAcquisitionBlocked).toBe(true);
  });

  it.each(['forage', 'barter'] as const)('keeps a restored %s Remedy checkpoint separate from unfinished acquisition until its captured Ailment is treated', kind => {
    const checkpoint = withImmediateRemedyCheckpoint<PendingForagingState | (ImmediateRemedyCheckpointState & { status: string })>(
      kind === 'forage' ? forageTransaction('resolved') : { status: 'completed' },
      'patient-a', ['ailment-a']
    );
    const stateForCheckpoint = (pending: typeof checkpoint | null): AcquisitionGuardState => ({
      ...emptyAcquisitionState(),
      ...(kind === 'forage' ? { pendingForaging: pending as PendingForagingState | null } : { pendingBarter: pending as AcquisitionGuardState['pendingBarter'] })
    });
    const restored = JSON.parse(JSON.stringify(checkpoint)) as typeof checkpoint;
    const guards = runAcquisitionGuards(stateForCheckpoint(restored));
    expect(guards.awaitingImmediateRemedy).toBe(true);
    expect(guards.acquisitionInProgress).toBe(false);
    expect(guards.acquisitionCheckpointBlocked).toBe(true);
    expect(guards.newAcquisitionBlocked).toBe(true);
    for (const [patientId, ailmentId] of [['patient-b', 'ailment-a'], ['patient-a', 'ailment-b']]) {
      const unrelatedTreatment = releaseImmediateRemedyCheckpoint(restored, patientId, ailmentId);
      expect(unrelatedTreatment).toEqual(restored);
      expect(runAcquisitionGuards(stateForCheckpoint(unrelatedTreatment)).newAcquisitionBlocked).toBe(true);
    }
    const treated = releaseImmediateRemedyCheckpoint(restored, 'patient-a', 'ailment-a');
    expect(treated).toBeNull();
    expect(runAcquisitionGuards(stateForCheckpoint(treated)).newAcquisitionBlocked).toBe(false);
  });

  const acquisitionInFlight = () => {
    const state = { ...emptyAcquisitionState(), pendingForaging: forageTransaction('choose-reagent') };
    return { state, snapshot: JSON.stringify(state), guards: runAcquisitionGuards(state) };
  };

  it.each(['handleSoddenLogHarvest', 'startBarter'])(
    'stops the actual %s callback before drawing, spending time, or replacing a pending acquisition', async name => {
      const { state, snapshot, guards } = acquisitionInFlight();
      const refuse = vi.fn();
      const drawPlayingCard = vi.fn();
      const updateState = vi.fn();
      const callback = executeAppInitializer(name, {
        state, ...guards, refuse, drawPlayingCard, updateState,
        newAcquisitionBlockingMessage: '진행 중인 획득을 먼저 마치세요.',
        acquisitionCheckpointBlockingMessage: '조제 체크포인트'
      }) as (...args: unknown[]) => unknown;
      // One says so beside its button, the other in the window it was pressed in.
      const said = await callback({});
      expect(said || refuse.mock.calls[0]?.[0]).toBe('진행 중인 획득을 먼저 마치세요.');
      expect(drawPlayingCard).not.toHaveBeenCalled();
      expect(updateState).not.toHaveBeenCalled();
      expect(JSON.stringify(state)).toBe(snapshot);
    }
  );

  // Their buttons are already closed with the reason beside them, so these stop without a popup.
  it.each(['executeForageDraw', 'handleScroungeForage', 'openGuaranteedScrounge', 'handleFinishScrounging'])(
    'keeps %s from drawing or spending time while another acquisition is unfinished', async name => {
      const { state, snapshot, guards } = acquisitionInFlight();
      const touched = { drawPlayingCard: vi.fn(), updateState: vi.fn(), forageCard: vi.fn(), openForageCard: vi.fn(), resolveScrounge: vi.fn() };
      const callback = executeAppInitializer(name, {
        state: { ...state, patients: [{ id: 'p' }] }, ...guards, ...touched,
        leavingBlocked: executeAppInitializer('leavingBlocked', { state, ...guards, newAcquisitionBlockingMessage: '진행 중인 획득을 먼저 마치세요.' })
      }) as (...args: unknown[]) => unknown;
      await callback('Forest', 'current', 'standard');
      for (const [used, call] of Object.entries(touched)) expect(call, used).not.toHaveBeenCalled();
      expect(JSON.stringify(state)).toBe(snapshot);
    }
  );

  it('offers the Independent trip once per Ailment, and never without a neighbouring place', () => {
    const places = (extra: object, mechanic = 'independent', nearRegions = ['Bog']) => (executeAppInitializer('foragePlaces', {
      state: { ...emptyAcquisitionState(), independentUsedThisAilment: false, ...extra }, getActiveFamiliarMechanic: () => mechanic,
      hereRegion: 'Forest', nearRegions, forageStop: '', currentWeight: 1, getMaxCarry: () => 3,
      localizeRegionLabel: (region: string) => region, forageProspects: () => [], forageHereBlockReason: () => ''
    }) as Array<{ places: Array<{ id: string }> }>).flatMap(group => group.places.map(place => place.id));
    expect(places({})).toEqual(['self:Forest:current', 'self:Bog:adjacent', 'familiar:Bog:adjacent']);
    expect(places({ independentUsedThisAilment: true })).toEqual(['self:Forest:current', 'self:Bog:adjacent']);
    expect(places({}, 'brave')).toEqual(['self:Forest:current', 'self:Bog:adjacent']);
    expect(places({}, 'independent', [])).toEqual(['self:Forest:current']);
  });

  it.each(['barter', 'remedy', 'reward'] as const)('preserves a queued Wasp draw while %s must finish first', kind => {
    const state = {
      ...emptyAcquisitionState(), companionStates: [{ companionId: 'wasp', pendingForageDraws: 1 }],
      currentRegion: 'Forest', pendingEncounter: null,
      ...(kind === 'barter' ? { pendingBarter: { status: 'awaiting-payment' } }
        : kind === 'remedy' ? { pendingBarter: withImmediateRemedyCheckpoint({ status: 'completed' } as ImmediateRemedyCheckpointState & { status: string }, 'patient-a', ['ailment-a']) }
          : { pendingTreatmentReward: {} })
    };
    const drawPlayingCard = vi.fn();
    const updateState = vi.fn((update: (current: typeof state) => typeof state) => expect(update(state)).toBe(state));
    const callback = executeAppInitializer('openPendingWaspForage', {
      useEffectEvent: (event: unknown) => event, updateState, drawPlayingCard,
      hasAcquisitionCheckpoint: (current: AcquisitionGuardState) => runAcquisitionGuards(current).awaitingImmediateRemedy
    }) as () => void;
    callback();
    expect(updateState).toHaveBeenCalledOnce();
    expect(drawPlayingCard).not.toHaveBeenCalled();
    expect(state.companionStates[0].pendingForageDraws).toBe(1);
  });

  it('offers every way to scrounge with its hours and the reason it is closed', () => {
    const place = executeAppInitializer('scroungePlace', {
      forageStop: '', scroungeHours: 2, localizeRegionLabel: (region: string) => region, state: {}, forageHereBlockReason: () => ''
    }) as (how: string, region: string, relation: string) => { label: string; blocked: string };
    expect(place('card', 'Forest', 'current')).toMatchObject({ label: '이곳, Forest · 1시간', blocked: '' });
    expect(place('card', 'Bog', 'adjacent')).toMatchObject({ label: '이웃한 Bog · 2시간', blocked: '' });
    expect(place('sure', 'Forest', 'current')).toMatchObject({ label: '이곳, Forest · 3시간', blocked: '3시간이 필요한데 2시간 남았어요' });
    expect(place('sure', 'Bog', 'adjacent')).toMatchObject({ label: '이웃한 Bog · 4시간', blocked: '4시간이 필요한데 2시간 남았어요' });
  });

  it('lets the player remove a mistaken reagent without leaving a stale treatment draft', () => {
    // On the bench a press puts it back; the Bag itself is changed only from the Bag page.
    expect(appSource).toContain('selectedBagItems.includes(id) ? selectedBagItems.filter(row => row !== id) : [...selectedBagItems, id]');
    const reconcile = vi.fn(({ draft, removedItemId }: { draft: { items: string[] }; removedItemId: string }) => ({ ...draft, items: draft.items.filter(id => id !== removedItemId) }));
    const discard = appFunction<(s: unknown, id: string, transaction: unknown) => Record<string, unknown>>('discardBagItem', {
      reconcileTreatmentDraftAfterBagRemoval: reconcile, canonicalToolsFromState: (s: { toolStates: unknown[] }) => s.toolStates,
      appendManualAdjustmentJournal: (s: { journals: unknown[] }, title: string, text: string) => ({ ...s, journals: [{ title, text }, ...s.journals] }),
      settleKoreanParticles: (text: string) => text, bagItemName: () => '대황'
    });
    const before = {
      bag: [{ id: 'leaf', type: 'reagent' }, { id: 'kettle', type: 'tool' }], toolStates: [{ instanceId: 'kettle' }],
      treatmentDraft: { status: 'draft', items: ['leaf', 'kettle'] }, journals: []
    };
    expect(discard(before, 'leaf', {})).toMatchObject({ bag: [{ id: 'kettle' }], treatmentDraft: { items: ['kettle'] }, toolStates: [{ instanceId: 'kettle' }] });
    expect(discard(before, 'kettle', {})).toMatchObject({ bag: [{ id: 'leaf' }], toolStates: [] });
    expect(discard({ ...before, treatmentDraft: { status: 'done', items: ['leaf'] } }, 'leaf', {})).toMatchObject({ treatmentDraft: { items: ['leaf'] } });
    expect(discard(before, 'gone', {})).toBe(before);
  });

  it('keeps a drawn card above the Play chapter, so turning a page cannot lose it', () => {
    const playViewSource = appSource.slice(appSource.indexOf('function PlayView('));
    expect(appSource).toContain('openForageCard={setForageOpening}');
    expect(playViewSource).not.toContain('setForageOpening] = useState');
  });

  it('takes a Remedy back whole while no card has been turned for it', () => {
    const view = (toolCards: object) => {
      const pending = { transactionId: 't', patientId: 'p', ailmentInstanceId: 'a', selectedItemIds: ['x'], toolCards, trinketRewardBonus: 0 };
      let state: object = { bag: ['x'], pendingTreatmentReward: pending };
      const result = executeAppInitializer('remedyResultView', {
        careWindow: 'remedy', state, treatmentPatient: null, treatmentAilment: null, MAWFOAM: 'maw', partName: () => '재료 — [PAIN 1]',
        givenRemedy: { pending, paid: null, gifted: null, asks: false, way: '', settled: { next: {} } },
        settleKoreanParticles: String, treatmentStoryOf: () => [], mawfoamLine: () => '', ownedToolName: () => '빗',
        updateState: (recipe: (s: object) => object) => { state = recipe(state); }
      }) as { onUndo?: () => void };
      result.onUndo?.();
      return { undo: Boolean(result.onUndo), state };
    };
    expect(view({})).toEqual({ undo: true, state: { bag: ['x'], pendingTreatmentReward: null } });
    expect(view({ comb: { suit: '♠', value: 2 } }).undo).toBe(false);
  });

  it('keeps destructive bag actions inside the journal interface', () => {
    const trinketStart = appSource.indexOf('const handleSpendTrinket');
    const trinketEnd = appSource.indexOf('\n\n  const handleToggleBandolier', trinketStart);
    const trinketSource = appSource.slice(trinketStart, trinketEnd);
    expect(trinketSource).toContain('await requestControlledPrompt');
    expect(trinketSource).toContain("tone: 'destructive'");
    expect(trinketSource).not.toContain('askWindowConfirm');
    expect(appSource).toContain('className="trinket-spend-button"');
  });

});
