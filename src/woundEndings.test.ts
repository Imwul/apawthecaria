import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';
import { consequencesToTell, oneOfEachDraw, tellOnce, woundAtStake } from './ailmentAftermath';
import { applyForcedJourneyAbandonment } from './rules';
import { ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID } from './rules/data/encounterRemedies';
import { startFixedEncounterRemedy } from './rules/patientEngine';
import { hasTitanRash, TITAN_RASH_FORAGING_LOCK } from './rules/ailmentWorldEffects';
import { applyEncounterConditionsAtAilmentStart } from './rules/encounterConditionRuntime';
import type { ManualEffectDraft } from './rules/almanackEngine';
import { resolveLeave, type LeaveRuntimeState } from './rules/leaveEngine';
import { playerFacingEngineJournal } from './journalSemantics';
import type { PatientState } from './rules/state';
import { endsInAScene, isWoundEnding, woundDeadline, woundEndingDraft } from './woundEndings';

const remedyOf = (id: string) => ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID.get(id)!;
const wounded = (id: string, status: PatientState['status'] = 'failed'): PatientState => {
  const remedy = remedyOf(id);
  const { patient } = startFixedEncounterRemedy({
    transactionId: 't', patient: null, remedyId: remedy.id, encounterId: remedy.encounterIds[0], choiceId: remedy.choiceId, patientName: '나', species: '쥐', context: '상처'
  }).value!;
  return { ...patient, status, ailments: patient.ailments.map(row => ({ ...row, status: 'failed' })) };
};
const journey = { patients: [], journeyActive: true, journey: { status: 'active' }, pendingEnding: null, downtimeRequired: false, reputation: 10, calendarDays: 4 };
const handOverPatients = appFunction<(s: object, id: string) => { patients: PatientState[]; activePatientId: string | null; needsLocalHelpBeforeMove: boolean }>('handOverPatients', {
  withCanonicalPatientView: (s: object) => s, patientHasActiveAilments: (row: PatientState) => row.status === 'active' && row.ailments.some(item => item.status === 'active')
});
const pay = (saved: object | null = null) => appFunction<(s: object, code: string | undefined, id: string) => Record<string, unknown>>('payForUnmadeRemedy', {
  saveJourneyByBlanket: () => saved, applyForcedJourneyAbandonment, handOverPatients,
  applyCalendarAdvanceWithEncounterExpiry: (s: object, day: number) => ({ ...s, calendarDays: day })
});
/** The windows that wait after these wounds failed. */
const windowsAfter = (patient: PatientState, state: object = { journeyActive: false, patients: [] }): Array<ManualEffectDraft | string> => {
  const queued: Array<ManualEffectDraft | string> = [];
  appFunction<(...args: unknown[]) => void>('enqueueConsequences', {
    consequencesToTell, oneOfEachDraw, ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, endsInAScene, woundEndingDraft, patientDisplayName: (name: string) => name,
    createPrintedManualDraft: (id: string) => id,
    enqueueManualDrafts: (_state: object, rows: Array<ManualEffectDraft | string | null>) => { queued.push(...rows.filter(row => row !== null)); }
  })(state, patient, patient.ailments.map(row => row.id), 't', 'here');
  return queued;
};
const told = (id: string, status?: PatientState['status'], state?: object) => windowsAfter(wounded(id, status), state).map(row => typeof row === 'string' ? row : row.printedText);

describe("the end of a wound of one's own", () => {
  it('ends the Journey when the fall was never treated, and the character stays (p.95)', () => {
    expect(pay()(journey, 'APOTHECARY_DIES', 't')).toMatchObject({ journeyActive: false, journey: { status: 'abandoned' }, downtimeRequired: true, reputation: 10, calendarDays: 4 });
    expect(told('encounter-remedy-talons-trauma')).toEqual([expect.stringContaining('이번 여정은 여기서 끝나요')]);
    expect(woundAtStake('APOTHECARY_DIES')).toContain('여정이 여기서 끝나요');
  });

  it('leaves whoever was being cared for to another apothecary, at no cost the book does not name', () => {
    const other = { ...wounded('encounter-remedy-fangs-with-wings', 'active'), id: 'p2', name: '보리' };
    const after = pay()({ ...journey, activePatientId: 'p2', needsLocalHelpBeforeMove: true, patients: [{ ...other, ailments: other.ailments.map(row => ({ ...row, status: 'active' })) }] }, 'APOTHECARY_DIES', 't');
    expect(after).toMatchObject({ reputation: 10, activePatientId: null, needsLocalHelpBeforeMove: false, patients: [{ status: 'departed', ailments: [{ status: 'failed', consequenceResolved: true }] }] });
    expect(told('encounter-remedy-talons-trauma', 'failed', after)).toEqual([expect.stringMatching(/여기서 끝나요\. 돌보던 보리는 다른 약제사가/)]);
  });

  it('lets a Knitted Blanket keep the Journey going (p.64)', () => {
    const saved = { ...journey, bag: [] };
    expect(pay(saved)(journey, 'APOTHECARY_DIES', 't')).toBe(saved);
    expect(told('encounter-remedy-talons-trauma', 'failed', saved)).toEqual([expect.stringContaining('여정은 이어져요')]);
  });

  it('asks how the rude words went down, also when the itch was left alone on purpose (p.157)', () => {
    for (const status of ['failed', 'departed'] as const) expect(told('encounter-remedy-fangs-with-wings', status)).toEqual([expect.stringContaining('길동무는 그 말을 어떻게 받아들였나요?')]);
  });

  it('tells of the days in bed once: the farewell has said it already (p.167)', () => {
    expect(told('encounter-remedy-fish-slap-wound')).toEqual([expect.stringContaining('3일이 지났어요')]);
    expect(told('encounter-remedy-fish-slap-wound', 'departed')).toEqual([]);
  });

  it('leaves a printed Ailment to its own Consequence and the Bear Lord to his rites', () => {
    expect(told('ailment-tickbitten-twice-shy')).toEqual(['ailment-tickbitten-twice-shy']);
    expect(told('encounter-remedy-bear-lord')).toEqual([]);
  });

  it('is a scene with nothing to decide, told in its own words', () => {
    const [draft] = windowsAfter(wounded('encounter-remedy-fangs-with-wings')) as ManualEffectDraft[];
    expect(isWoundEnding(draft)).toBe(true);
    expect(draft).toMatchObject({ ownerType: 'ailment', trigger: 'treatment-failure', sourcePage: 157, inputFields: [], actionTemplates: [], followUpRequirements: [], transactionId: null });
    expect(partOf('manualSceneText')).toContain('isWoundEnding(draft) ? draft.printedText');
  });

  it('says until when it has to be treated instead of counting hours it does not have', () => {
    const timeLeft = appFunction<(patient: object, ailment: object) => string>('ailmentTimeLeft', { ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, woundDeadline, SEVERITY_WORD: { lesser: '가벼운' } });
    const said = (id: string) => { const patient = wounded(id); return timeLeft(patient, patient.ailments[0]); };
    expect(said('encounter-remedy-talons-trauma')).toBe('12시간 가운데 12시간 남았어요');
    expect(said('encounter-remedy-titan-rash')).toBe('정해진 시간은 없어요');
    expect(said('encounter-remedy-deluge-cold')).toContain('이곳을 떠나기 전에');
    expect(said('encounter-remedy-fish-slap-wound')).toContain('돌보던 환자의 시간이');
    const patient = { timers: [{ ailmentInstanceId: 'a', current: 3, maximum: 9 }] };
    expect(timeLeft(patient, { id: 'a', ailmentId: 'ailment-paw-rot', severity: 'lesser', specialState: {} })).toBe('가벼운 질환 · 9시간 가운데 3시간 남았어요');
  });

  it('says what is at stake, and speaks of time only when there is a limit', () => {
    const line = appFunction<(s: object, row: object) => string>('woundStakeLine', { ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, woundStakeOf: () => '큰일이 나요.' });
    expect(line({}, { ailmentId: 'encounter-remedy-talons-trauma' })).toBe('제때 고치지 못하면: 큰일이 나요.');
    expect(line({}, { ailmentId: 'encounter-remedy-titan-rash' })).toBe('큰일이 나요.');
  });

  it('is settled wherever the time runs out', () => {
    for (const path of ['handlePassHour', 'settleExpiredPatientAfterTimer']) expect(partOf(path)).toContain('payForExpiredWounds(');
    expect(partOf('failFixedRemedyDeadline')).toContain('enqueueConsequences(');
    expect(appSource).not.toContain('실패 결과를 적용했습니다');
  });
});

describe('the Titan Rash (p.99)', () => {
  const lock = `${TITAN_RASH_FORAGING_LOCK}:old`;
  const takeUp = appFunction<(s: object, id: string) => { patients: PatientState[]; activePatientId: string; needsLocalHelpBeforeMove: boolean; manualConditions: string[] }>('takeUpTitanRash', {
    TITAN_RASH: 'encounter-remedy-titan-rash', TITAN_RASH_FORAGING_LOCK, hasTitanRash, ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, startFixedEncounterRemedy,
    fixedEncounterPatientIdentity: () => ({ name: '나', species: '쥐' }), resolveCurrentMapLocationKey: () => 'here',
    withCanonicalPatientView: (s: object) => s, replacePatient: (rows: PatientState[], row: PatientState) => [...rows, row]
  });
  const state = { activePatientId: null, patients: [], bio: {}, manualConditions: ['other', lock], needsLocalHelpBeforeMove: true };

  it('can be treated again later, and remembers who still waits for help', () => {
    const next = takeUp(state, 't');
    expect(next.patients).toHaveLength(1);
    expect(next.patients[0]).toMatchObject({ id: next.activePatientId, timers: [], ailments: [{ ailmentId: 'encounter-remedy-titan-rash', specialState: { takenUpAgain: true, previousMovementBlocked: true } }] });
    expect(next.manualConditions).toEqual(['other', `${TITAN_RASH_FORAGING_LOCK}:${next.activePatientId}`]);
    expect(partOf('sendPatientAway')).toContain('needsLocalHelpBeforeMove: helpStillNeeded');
  });

  it('does nothing without a rash or beside a Patient', () => {
    const well = { ...state, manualConditions: [] };
    expect(takeUp(well, 't')).toBe(well);
    const busy = { ...state, activePatientId: 'p' };
    expect(takeUp(busy, 't')).toBe(busy);
  });

  it('starts every new Ailment without Points', () => {
    const patient = { ...wounded('encounter-remedy-fangs-with-wings'), foragingPoints: 0 };
    expect(applyEncounterConditionsAtAilmentStart([lock], patient, 5).foragingPoints).toBe(0);
    expect(applyEncounterConditionsAtAilmentStart([], patient, 5).foragingPoints).toBe(5);
  });

  it('says why an empty-handed search earns nothing', () => {
    const note = appFunction<(s: object, pending: object) => string>('emptyHandedNote', { hasTitanRash, leaveForageEmptyHanded: vi.fn() });
    expect(note({ activeAilment: { foragingPoints: 0 }, manualConditions: [lock] }, {})).toContain('티탄 발진이 나을 때까지');
  });
});

describe('how the Journal names a wound of one\'s own', () => {
  const closed = (patient: PatientState, status: 'failed' | 'treated') => playerFacingEngineJournal(resolveLeave({
    transactionId: 'leave', status, journalNote: '다 낫지 못한 채 치료가 끝났어요.', journalAuthorship: 'system',
    state: {
      patient, reputation: 5, inventory: [], trinkets: 0, foragingPoints: 0, pendingObligation: null, journalEvents: [], appliedTransactionIds: [],
      currentRegion: 'forest'
    } as unknown as LeaveRuntimeState
  }).value!.journalEvents[0]).title;

  it('never says a Patient was sent away', () => {
    expect(closed(wounded('encounter-remedy-talons-trauma'), 'failed')).toBe('상처를 제때 고치지 못했어요');
    const cured = wounded('encounter-remedy-talons-trauma', 'active');
    expect(closed({ ...cured, ailments: cured.ailments.map(row => ({ ...row, status: 'treated' as const })) }, 'treated')).toBe('상처를 다 고치고 다시 길 위로');
  });

  it('keeps the farewell for everyone else', () => {
    const local = wounded('encounter-remedy-talons-trauma');
    expect(closed({ ...local, ailments: local.ailments.map(row => ({ ...row, specialState: {} })) }, 'failed')).toBe('환자를 떠나보내고 다시 길 위로');
  });
});

describe('how often the Journal tells that the time ran out', () => {
  const entries = [{ id: 't:leave:journal' }, { id: 't:failure:journal' }, { id: 'older' }];
  const waiting = (transactionId: string) => ({ manualEffectQueue: [{ context: { encounterTransactionId: `${transactionId}:ailment-1` } }], journals: entries });

  it('leaves it to the window that waits, which writes its own entry', () => {
    expect(tellOnce(waiting('t:failure'), 't:failure', ['t:failure:journal', 't:leave:journal']).journals).toEqual([{ id: 'older' }]);
  });

  it('keeps one entry when no window follows', () => {
    expect(tellOnce({ manualEffectQueue: [], journals: entries }, 't:failure', ['t:failure:journal', 't:leave:journal']).journals).toEqual([{ id: 't:failure:journal' }, { id: 'older' }]);
    expect(tellOnce(waiting('someone-else'), 't:failure', ['t:failure:journal', 't:leave:journal']).journals).toHaveLength(2);
  });

  it('holds wherever time can run out', () => {
    for (const path of ['handlePassHour', 'settleExpiredPatientAfterTimer', 'failFixedRemedyDeadline']) expect(partOf(path)).toContain('tellOnce(');
  });
});
