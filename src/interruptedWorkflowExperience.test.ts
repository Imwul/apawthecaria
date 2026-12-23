import { describe, expect, it, vi } from 'vitest';
import { helperAnswer } from './journeyPages';
import { appFunction, appSource, partOf } from './appFunctionTestkit';
import { restartArrival } from './patientArrival';

describe('interrupted workflow lifecycle wiring', () => {
  it('flushes only the three scoped meaningful drafts at the pagehide boundary', () => {
    expect(appSource.match(/window\.addEventListener\('pagehide'/g)).toHaveLength(3);
    expect(appSource).toContain('flushSync(() => persistJourneyDraftNow())');
    expect(appSource).toContain('flushSync(() => persistPatientIdentity())');
    expect(appSource).toContain('flushSync(() => persistCharacterDraftNow())');
    expect(appSource.match(/window\.addEventListener\(WORKFLOW_DRAFT_FLUSH_EVENT/g)).toHaveLength(3);
    expect(appSource.match(/window\.addEventListener\(WORKFLOW_DRAFT_CONTROL_EVENT/g)).toHaveLength(3);
    expect(appSource).toContain('const flushWorkflowDrafts = () => window.dispatchEvent(new Event(WORKFLOW_DRAFT_FLUSH_EVENT))');
    expect(appSource.match(/flushWorkflowDrafts\(\);/g)).toHaveLength(8);
  });

  it('flushes the old campaign before cloud replacement, import, sign-out, or upload reads', () => {
    const replacementBoundaries = [
      ['const loadCloudRecord =', 'resetCampaignScopedUi();'],
      ['const handleSignOut =', 'await signOut(auth);'],
      ['const handleDownloadCloudSlot =', 'resetCampaignScopedUi();'],
      ['const handleUploadCloudSlot =', 'safeLocalStorageGetItem(CAMPAIGN_SAVE_KEY)'],
      ['onCampaignImported={(nextState: GameState) => {', 'resetCampaignScopedUi();']
    ] as const;
    for (const [startMarker, endMarker] of replacementBoundaries) {
      const start = appSource.indexOf(startMarker);
      const end = appSource.indexOf(endMarker, start);
      const boundarySource = appSource.slice(start, end);
      expect(start).toBeGreaterThan(-1);
      expect(end).toBeGreaterThan(start);
      expect(boundarySource).toContain('flushWorkflowDrafts();');
    }
    expect(appSource).toContain('if (record.slot !== readActiveCloudSlot()) flushWorkflowDrafts();');
    expect(appSource).toContain('const previousSlot = readActiveCloudSlot();');
    expect(appSource).toContain("controlWorkflowDrafts('suspend')");
    expect(appSource).toContain("controlWorkflowDrafts('discard')");
    expect(appSource).toContain("if (resumeSuspendedWorkflowDrafts) controlWorkflowDrafts('resume')");
    expect(appSource).toContain('const remaining = await flushQueuedCloudSavesForCurrentUser();');
    expect(appSource).toContain('(entry.slot === previousSlot || entry.slot === slot)');
    const uploadStart = appSource.indexOf('const handleUploadCloudSlot =');
    const uploadEnd = appSource.indexOf('const handleReset =', uploadStart);
    const uploadSource = appSource.slice(uploadStart, uploadEnd);
    expect(uploadSource).toContain('remaining.some(entry => entry.ownerUid === uid && entry.slot === slot)');
    const downloadStart = appSource.indexOf('const handleDownloadCloudSlot =');
    const downloadEnd = appSource.indexOf('const handleUploadCloudSlot =', downloadStart);
    const downloadSource = appSource.slice(downloadStart, downloadEnd);
    expect(downloadSource).not.toContain('if (readCloudAccountBinding() === uid)');
    expect(downloadSource).toContain('const remaining = await flushQueuedCloudSavesForCurrentUser();');
    expect(downloadSource).toContain('entry.ownerUid === uid');
    expect(appSource).toContain('const latestSlots = await refreshCloudSlots(uid);');
    expect(appSource.indexOf('const latestSlots = await refreshCloudSlots(uid);'))
      .toBeLessThan(appSource.indexOf('const payload = await readCloudSlotPayload(record, uid);', appSource.indexOf('const handleDownloadCloudSlot =')));
  });

  it('keeps the cloud slot dialog modal while a slot operation is in flight', () => {
    expect(appSource).toContain("if (event.key === 'Escape' && !busy) onClose();");
    expect(appSource).toContain('<button type="button" autoFocus disabled={busy} onClick={onClose}>');
    expect(appSource).toContain('if (!auth || cloudSlotBusy || cloudSlotOperationInFlightRef.current) return;');
    expect(appSource).toContain('if (cloudSlotBusy || cloudSlotOperationInFlightRef.current) return;');
    expect(appSource).toContain('if (!cloudSlotBusy && !cloudSlotOperationInFlightRef.current) setShowCloudSlots(false);');
    expect(appSource).toContain("if (busy && event.key === 'Tab')");
    expect(appSource).toContain('busyStatusRef.current?.focus();');
  });

  it('invalidates stale async bootstrap work when the signed-in account changes', () => {
    expect(appSource).toContain('const authBootstrapGenerationRef = useRef(0);');
    expect(appSource).toContain('const authBootstrapUserUidRef = useRef<string | null>(null);');
    expect(appSource).toContain('if (authBootstrapUserUidRef.current !== nextUid) cloudBootstrapSkipped.current = false;');
    expect(appSource).toContain('const bootstrapGeneration = ++authBootstrapGenerationRef.current;');
    expect(appSource).toContain('auth.currentUser?.uid === u?.uid');
    expect(appSource).toContain('if (cloudBootstrapSkipped.current || !bootstrapStillCurrent()) return;');
    expect(appSource).toContain('if (bootstrapStillCurrent()) setCloudBootstrapComplete(true);');
    expect(appSource).toContain('const cloudSlotOperationGenerationRef = useRef(0);');
    expect(appSource).toContain('auth?.currentUser?.uid === uid;');
    expect(appSource).toContain('// Slot labels are account data too.');
    expect(appSource).toContain('setShowCloudSlots(false);\n      setCloudSlotViews(emptyCloudSlotViews());');
    expect(appSource).toContain('readSaveOutbox().some(entry => entry.ownerUid === u.uid && entry.slot === cloudRecord.slot)');
    expect(appSource).toContain('if (auth?.currentUser?.uid !== expectedUid) return;');
  });

  it('flushes the old campaign before an intentional full reset, then lets the reset win', () => {
    const resetStart = appSource.indexOf('const handleReset =');
    const resetEnd = appSource.indexOf('if (loading || !cloudBootstrapComplete || !state)', resetStart);
    const resetSource = appSource.slice(resetStart, resetEnd);
    expect(resetSource.indexOf("changeActiveTab('bio')")).toBeLessThan(resetSource.indexOf('updateState(() => syncWorldMemory(INITIAL_STATE))'));
  });

  it('fully abandons Journey preparation modes as well as their values', () => {
    const replaceStart = appSource.indexOf('const replaceJourneyPreparationLocalState =');
    const replaceEnd = appSource.indexOf('const buildJourneyPreparationDraft =', replaceStart);
    const replaceSource = appSource.slice(replaceStart, replaceEnd);
    const clearStart = appSource.indexOf('const clearJourneyStartDraft =');
    const clearEnd = appSource.indexOf('const handleRestartJourneyPlanning =', clearStart);
    const clearSource = appSource.slice(clearStart, clearEnd);
    expect(replaceSource).toContain("setJourneyDestinationMode(draft?.destinationMode || 'draw')");
    expect(replaceSource).toContain("setJourneyGoalMode(draft?.goalMode || 'table')");
    expect(clearSource).toContain('replaceJourneyPreparationLocalState(null)');
    expect(clearSource).toContain('workflowDrafts: { ...current.workflowDrafts, journey: null }');
  });

  it('invalidates a Journey draft when its origin or season changed during navigation', () => {
    expect(appSource).toContain('journeyDraftCandidate.context.originId === journeyOriginId');
    expect(appSource).toContain('candidate.context.season !== current.currentSeason');
    expect(appSource).toContain('const journeyDraftContextRef = useRef');
    expect(appSource).toContain('replaceJourneyPreparationLocalState(savedJourneyDraft)');
    expect(appSource).toContain('debounce/navigation flush cannot resurrect the old context as a new draft');
  });

  it('persists the exact Journey destination selected from either map interaction path', () => {
    const picked = (name: string, args: unknown[], bindings: Record<string, unknown> = {}) => {
      const saved = vi.fn(); const chosen = vi.fn(); const confirmed = vi.fn();
      appFunction<(...rest: unknown[]) => void>(name, {
        useCallback: (run: unknown) => run, playMapMode: 'destination', journeyOriginId: 'home', journeyDestinationMode: 'choose', journeyGraph: { far: {} },
        journeyDestinationCandidates: [], routeGraphNodes: { far: {} }, setDestName: chosen, setJourneyDistanceConfirmedManually: confirmed,
        scheduleJourneyDraftPersistence: saved, setStartMessage: vi.fn(), ...bindings
      })(...args);
      return { saved: saved.mock.calls, chosen: chosen.mock.calls, confirmed: confirmed.mock.calls };
    };
    const kept = { saved: [['destinationId', 'distanceConfirmedManually']], chosen: [['far']], confirmed: [[false]] };
    expect(picked('handlePlayMapSelection', ['far'])).toEqual(kept);
    expect(picked('handlePlayMapSelection', ['home']).saved).toEqual([]);
    expect(picked('handlePlayMapSelection', ['far'], { journeyDestinationMode: 'draw' }).saved).toEqual([]);
    expect(partOf('handlePlayMapPick').match(/scheduleJourneyDraftPersistence\('destinationId'/g)?.length).toBeGreaterThan(0);
  });

  it('keeps every Journey-start answer the moment it is given, and none that can no longer be given', () => {
    const page = partOf('journeyStartPage');
    for (const [setter, field] of [['setJourneyClayPotPlant', 'clayPotReagentId'], ['setJourneyResourcefulReagent', 'resourcefulReagent'], ['setJourneyIngenuitiveTool', 'ingenuitiveTool']]) {
      expect(page).toContain(`${setter}(value); scheduleJourneyDraftPersistence('${field}')`);
    }
    const options = [{ value: 'mint', label: '박하' }, { value: 'sage', label: '세이지' }];
    expect(helperAnswer(options, 'sage', 'mint')).toBe('sage');
    // Out of season, or from another Familiar: last time's answer, or none.
    expect(helperAnswer(options, 'gone', 'mint')).toBe('mint');
    expect(helperAnswer(options, 'gone', null)).toBe('');
  });

  it('clears Patient identity after any committed intake outcome, including no active Patient', () => {
    expect(appSource).toContain('state.appliedTransactionIds.includes(draftTransactionId)');
    expect(appSource).toContain("workflowDrafts: { ...current.workflowDrafts, patient: null }");
    // A visit written down already only loses its draft; it is never written twice.
    const visit = { transactionId: 't' };
    const state = { appliedTransactionIds: ['t'], patients: [], workflowDrafts: { patient: visit, other: 1 } };
    const welcome = appFunction<(s: object, draft: object) => { next: object }>('welcomePatient');
    expect(welcome(state, visit).next).toEqual({ ...state, workflowDrafts: { patient: null, other: 1 } });
    const stored = { ...state, appliedTransactionIds: [], patients: [{ id: 'patient-t' }], workflowDrafts: { patient: null } };
    expect(welcome(stored, visit).next).toBe(stored);
  });

  it('invalidates stale Patient cards before resuming while retaining safe identity text', () => {
    expect(appSource).toContain('const patientDiagnosisContextKeyFor = (value: GameState): string =>');
    expect(appSource).toContain('clinicServiceArea(clinicRuntime, clinic.id).includes(currentLocationId)');
    expect(appSource).toContain("getActiveFamiliarMechanic(value) === 'ingenuitive'");
    expect(appSource).toContain('patientDiagnosisKey: patientDiagnosisContextKeyFor(pendingRewardMigrationState)');
    expect(appSource.match(/patientDraftDiagnosisContextKey\(/g)).toHaveLength(1);

    const fits = appFunction<(s: object, draft: object) => boolean>('arrivalStillFits', { patientCreationContextFor: (s: { here: string }) => ({ locationId: s.here }) });
    const draft = { transactionId: 'old', context: { locationId: 'forest-1' }, name: '보리', initialNote: '비를 맞고 왔다', personalityCard: { suit: '♥', value: 3 } };
    expect(fits({ here: 'forest-1' }, draft)).toBe(true);
    expect(fits({ here: 'bog-2' }, draft)).toBe(false);
    // Met again elsewhere: new cards, the same words.
    const written = vi.fn();
    appFunction<() => void>('meetPatient', {
      arrivalBlocked: '', elsewhere: false, state: { here: 'bog-2' }, arrivalDraft: draft, arrivalStillFits: fits, restartArrival,
      patientNameDraft: '보리', patientInitialNoteDraft: '비를 맞고 왔다', createClientTransaction: () => ({ id: 'new' }),
      emptyArrivalDraft: (id: string) => ({ transactionId: id, personalityCard: null, name: '', initialNote: '' }),
      followArrival: vi.fn(), dealtArrival: (next: object) => next, writeArrival: written, careLaidAside: new Set(), setOpenedCare: vi.fn()
    })();
    expect(written).toHaveBeenCalledWith({ transactionId: 'new', personalityCard: null, name: '보리', initialNote: '비를 맞고 왔다' }, draft);
  });

  it('makes an answer to a visit that is no longer there inert', () => {
    const draft = { transactionId: 't', updatedAt: 1 };
    const next = { ...draft, updatedAt: 2, species: '두더지' };
    const write = (current: object, fits = true) => {
      let result: object = {};
      appFunction<(next: object, base: object) => void>('writeArrival', {
        arrivalStillFits: () => fits, updateState: (recipe: (s: object) => object) => { result = recipe(current); }
      })(next, draft);
      return result;
    };
    const waiting = { activePatientId: null, workflowDrafts: { patient: draft } };
    expect(write(waiting)).toMatchObject({ workflowDrafts: { patient: next } });
    for (const other of [
      { ...waiting, activePatientId: 'someone' },
      { ...waiting, workflowDrafts: { patient: { ...draft, transactionId: 'another-campaign' } } },
      { ...waiting, workflowDrafts: { patient: { ...draft, updatedAt: 5 } } },
      { ...waiting, workflowDrafts: { patient: null } }
    ]) expect(write(other)).toBe(other);
    expect(write(waiting, false)).toBe(waiting);
  });

  it('freezes Treatment inputs before reward choice and guards the one-shot commit', () => {
    const pending = { transactionId: 't', patientId: 'p', ailmentInstanceId: 'a', sourceFingerprint: 'as-it-was' };
    const state = {
      activePatientId: 'p', bag: [], appliedTransactionIds: [], pendingTreatmentReward: pending,
      patients: [{ id: 'p', ailments: [{ id: 'a', status: 'active' }] }]
    };
    // The cure on the table is only worked out again while Bag, Tools and Patient are what they were.
    const compatible = vi.fn(() => false);
    const input = appFunction<(s: object, row: object, gifting: boolean) => object | null>('treatmentInputOf', {
      pendingTreatmentRewardIsCompatible: compatible, canonicalToolsFromState: () => [], treatmentRewardSourceFingerprint: () => 'now'
    });
    expect(input(state, pending, false)).toBeNull();
    expect(compatible).toHaveBeenCalledWith(pending, expect.objectContaining({ sourceFingerprint: 'now', appliedTransactionIds: [] }));
    expect(input({ ...state, patients: [{ id: 'p', ailments: [{ id: 'a', status: 'cured' }] }] }, pending, false)).toBeNull();

    // Pressing twice, or a second tab, settles the same cure once.
    const settled = vi.fn((s: { pendingTreatmentReward: object | null }) => ({ next: { ...s, pendingTreatmentReward: null, scroungingMode: true } }));
    let saved: { pendingTreatmentReward: object | null } = state;
    const finish = appFunction<(note: string) => void>('finishRemedy', {
      givenRemedy: { pending, way: '', settled: { next: state } }, state, settleTreatment: settled, treatmentStoryOf: () => [],
      updateState: (recipe: (s: typeof saved) => typeof saved) => { saved = recipe(saved); }, tellCare: vi.fn(), closeCare: vi.fn(),
      setSelectedBagItems: vi.fn(), setSelectedTools: vi.fn(), setUsePurify: vi.fn(), window: { setTimeout: vi.fn() }
    });
    finish('');
    const once = saved;
    expect(once.pendingTreatmentReward).toBeNull();
    finish('');
    expect(saved).toBe(once);
    expect(partOf('settleTreatment')).toContain('pendingTreatmentReward: null');
    expect(appSource).toContain('toolInstanceIds: canonicalToolsFromState(pendingRewardMigrationState).map(tool => tool.instanceId)');
    expect(appSource).toContain('sourceFingerprint: pendingTreatmentRewardCandidate');
  });
});
