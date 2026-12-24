import { describe, expect, it, vi } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { consequenceAtStake, consequencesToTell, failedTogether, noNewsSpreads, oneOfEachDraw, thisSeasonOnly, woundAtStake } from './ailmentAftermath';
import { AILMENTS } from './rules/data/ailments';
import { AILMENT_WORLD_OWNERS } from './rules/ailmentWorldEffects';
import { ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, isOwnWound } from './rules/data/encounterRemedies';
import { resolveLeave } from './rules';
import type { PatientAilmentState, PatientState } from './rules/state';

const ailment = (ailmentId: string, more: Partial<PatientAilmentState> = {}): PatientAilmentState => ({
  id: `p:${ailmentId}:1:${more.instance || 1}`, ailmentId, severity: 'severe', timerIds: [`p:${ailmentId}:1:${more.instance || 1}:timer`],
  conditionIds: [], treatmentHistoryIds: [], status: 'active', instance: 1, repeatIndex: more.instance || 1, specialState: {},
  successResolved: false, failureResolved: false, consequenceResolved: false, effectIds: [], ...more
});
const patientWith = (ailments: PatientAilmentState[], more: Partial<PatientState> = {}): PatientState => ({
  id: 'p', name: '보리', species: '고슴도치', status: 'active', foragingPoints: 0, reagentsGathered: [], ailments,
  timers: ailments.flatMap(row => row.timerIds.map(id => ({ id, ailmentInstanceId: row.id, current: 2, maximum: 6, status: 'active' as const }))),
  conditions: [], treatmentHistory: [], journalEvents: [], ...more
} as unknown as PatientState);

/** The app's own function over the real leave rule; only the windows and the map are stood in for. */
const sendAway = (patients: PatientState[], state: object = {}) => {
  const enqueueConsequences = vi.fn((s: object) => s);
  const recordQuestFailures = vi.fn((s: object) => s);
  const applyTravelEncounterForcedSeasonRest = vi.fn((s: object) => ({ ...s, rested: true }));
  const run = appFunction<(s: object, id: string, transactionId: string, note: string, story: string[]) => { next: Record<string, unknown>; problem?: string }>('sendPatientAway', {
    resolveLeave,
    toLeaveRuntime: (s: { reputation: number }, patient: PatientState) => ({
      patient, reputation: s.reputation, inventory: [], trinkets: 0, foragingPoints: 0, pendingObligation: null, journalEvents: [], appliedTransactionIds: []
    }),
    applyLeaveRuntime: (s: { patients: PatientState[] }, runtime: { patient: PatientState; reputation: number }) => ({
      ...s, reputation: runtime.reputation, activePatientId: null, patients: s.patients.map(row => row.id === runtime.patient.id ? runtime.patient : row)
    }),
    patientHasActiveAilments: (row: PatientState) => row.status === 'active' && row.ailments.some(item => item.status === 'active'),
    isOwnWound,
    withCanonicalPatientView: (s: object) => s, resolveCurrentMapLocationKey: () => 'here',
    ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID,
    payForUnmadeRemedy: appFunction('payForUnmadeRemedy', {
      saveJourneyByBlanket: () => null, applyForcedJourneyAbandonment: (s: object) => ({ ...s, journeyActive: false }), handOverPatients: (s: object) => s,
      applyCalendarAdvanceWithEncounterExpiry: (s: object, day: number) => ({ ...s, calendarDays: day })
    }),
    enqueueConsequences, recordQuestFailures, applyTravelEncounterForcedSeasonRest
  });
  return { ...run({ journeyActive: true, journals: [{ id: 't:journal', title: '환자를 떠나보내고 다시 길 위로' }], reputation: 10, calendarDays: 4, patients, activePatientId: patients[0].id, ...state }, patients[0].id, 't', '', ['떠났어요.']), enqueueConsequences, recordQuestFailures };
};

describe('sending a Patient away before they are cured (pp.36-37)', () => {
  it('costs the Reputation and also brings the printed Consequences, as running out of time does', () => {
    const { next, enqueueConsequences, recordQuestFailures } = sendAway([patientWith([
      ailment('ailment-snail-ails'), ailment('ailment-paw-rot', { severity: 'lesser' }), ailment('ailment-firstfever', { severity: 'lesser', status: 'treated' })
    ])]);
    expect(next).toMatchObject({ reputation: 6, needsLocalHelpBeforeMove: false, treatmentDraft: null, pendingAlternativeAcquisition: null });
    const ids = ['p:ailment-snail-ails:1:1', 'p:ailment-paw-rot:1:1'];
    expect(enqueueConsequences.mock.calls[0]).toEqual([expect.anything(), expect.objectContaining({ id: 'p', status: 'departed' }), ids, 't', 'here']);
    expect(recordQuestFailures).toHaveBeenCalledWith(expect.anything(), 't', ids);
  });

  it('settles both endings through the same helpers', () => {
    for (const helper of ['enqueueConsequences(', 'recordQuestFailures(']) {
      expect(partOf('settleExpiredPatientAfterTimer')).toContain(helper);
      expect(partOf('sendPatientAway')).toContain(helper);
    }
  });

  it('takes the apothecary prisoner when the pirates\' Patient is sent away', () => {
    expect(sendAway([patientWith([ailment('ailment-paw-rot', { specialState: { failureOutcome: 'taken-prisoner' } })])]).next).toMatchObject({ rested: true });
  });

  it('brings back whoever was being cared for before a wound of one\'s own', () => {
    const wound = patientWith([ailment('encounter-remedy-thousand-biters', { timerIds: [], specialState: { encounterRemedy: true, rewardMode: 'none', previousActivePatientId: 'first' } })]);
    const first = patientWith([ailment('ailment-snail-ails')], { id: 'first' });
    expect(sendAway([wound, first]).next).toMatchObject({ activePatientId: 'first', needsLocalHelpBeforeMove: true });
  });

  it('pays the printed price of a wound that was left as it was (p.88, p.157, p.167)', () => {
    const left = (id: string) => sendAway([patientWith([ailment(id, { timerIds: [], specialState: { encounterRemedy: true, rewardMode: 'none' } })])]).next;
    expect(left('encounter-remedy-thousand-biters')).toMatchObject({ reputation: 9, calendarDays: 4, journals: [{ title: '치료를 그만두고 다시 길 위로' }] });
    expect(left('encounter-remedy-deluge-cold')).toMatchObject({ reputation: 10, calendarDays: 7 });
    expect(left('encounter-remedy-fish-slap-wound')).toMatchObject({ reputation: 10, calendarDays: 7 });
    expect(left('encounter-remedy-talons-trauma')).toMatchObject({ reputation: 10, calendarDays: 4, journeyActive: false });
    expect(left('encounter-remedy-sick-tadpoles')).toMatchObject({ reputation: 10, calendarDays: 4 });
  });
});

describe('which Consequences are told', () => {
  const herd = (id: string, statuses: PatientAilmentState['status'][]) => statuses.map((status, index) => ailment(id, { instance: index + 1, status }));
  const told = (rows: PatientAilmentState[], ids = rows.filter(row => row.status === 'failed').map(row => row.id)) => consequencesToTell(rows, ids).map(row => row.id);

  it('tells one Consequence for the three beasts of one Groundhog panic (p.107)', () => {
    expect(told(herd('ailment-groundhog-syndrome', ['failed', 'failed', 'failed']))).toEqual(['p:ailment-groundhog-syndrome:1:1']);
  });

  it('tells each of two separate draws', () => {
    const rows = [ailment('ailment-wingbreak', { status: 'failed' }), ailment('ailment-wingbreak', { status: 'failed', id: 'p:ailment-wingbreak:2:1' })];
    expect(told(rows)).toHaveLength(2);
  });

  it('spreads the news of the bad dough only when nobody at all was cured (p.112)', () => {
    expect(told(herd('ailment-soured-dough', ['failed', 'failed', 'failed', 'failed']))).toHaveLength(1);
    expect(told(herd('ailment-soured-dough', ['treated', 'failed', 'failed', 'failed']))).toEqual([]);
    // Someone can still be cured.
    expect(told(herd('ailment-soured-dough', ['failed', 'active', 'failed', 'failed']))).toEqual([]);
  });

  it('still says what became of the others when time ran out and no news spread', () => {
    const rows = herd('ailment-soured-dough', ['treated', 'failed', 'failed', 'failed']);
    expect(oneOfEachDraw(rows, rows.slice(1).map(row => row.id)).map(row => row.id)).toEqual(['p:ailment-soured-dough:1:2']);
    expect(noNewsSpreads(rows, rows[1])).toContain('소문은 퍼지지 않았어요');
    expect(noNewsSpreads(herd('ailment-soured-dough', ['failed', 'failed', 'failed', 'failed']), rows[1])).toBe('');
    expect(noNewsSpreads(herd('ailment-groundhog-syndrome', ['treated', 'failed', 'failed']), ailment('ailment-groundhog-syndrome', { instance: 2 }))).toBe('');

    const queued = (status: PatientState['status']) => {
      const drafts: unknown[] = [];
      appFunction<(...args: unknown[]) => void>('enqueueConsequences', {
        consequencesToTell, oneOfEachDraw, ENCOUNTER_REMEDY_BY_PATIENT_AILMENT_ID, createPrintedManualDraft: (id: string) => id,
        enqueueManualDrafts: (_state: object, rows: unknown[]) => { drafts.push(...rows); }
      })({}, patientWith(rows, { status }), rows.slice(1).map(row => row.id), 't', 'here');
      return drafts;
    };
    // The farewell window has already told a Patient who was sent away.
    expect(queued('departed')).toEqual([]);
    expect(queued('failed')).toEqual(['ailment-soured-dough']);
  });

  it('counts everyone of the draw in the one window about them', () => {
    const rows = herd('ailment-groundhog-syndrome', ['failed', 'treated', 'failed']);
    expect(failedTogether(rows, rows[0]).map(row => row.id)).toEqual(['p:ailment-groundhog-syndrome:1:1', 'p:ailment-groundhog-syndrome:1:3']);
    const lead = appFunction<(s: object, draft: object) => { lines: string[] }>('ailmentSceneLead', {
      patientDisplayName: (name: string) => name, getTreatmentAilmentDefinition: () => ({ displayName: '땅다람쥐 신드롬' }),
      SEVERITY_VALUE: { dire: 4 }, SEVERITY_WORD: { dire: '위급한' }, reputationLostOver: () => 20, settleKoreanParticles: (text: string) => text,
      failedTogether, isOwnWound: () => false
    });
    const all = herd('ailment-groundhog-syndrome', ['failed', 'failed', 'failed']).map(row => ({ ...row, severity: 'dire' as const }));
    const draft = { ownerType: 'ailment', trigger: 'treatment-failure', context: { patientId: 'p', ailmentInstanceId: all[0].id } };
    expect(lead({ patients: [patientWith(all, { status: 'failed' })] }, draft).lines.at(-1)).toBe('위급한 질환이 셋이라 길드 명성이 12 내려갔어요.');
    expect(lead({ patients: [patientWith(all.slice(0, 1), { status: 'failed' })] }, draft).lines.at(-1)).toBe('위급한 질환이라 길드 명성이 4 내려갔어요.');
  });

  it('is told the same way wherever the time runs out', () => {
    expect(partOf('handlePassHour')).toContain('enqueueConsequences(');
    expect(partOf('handlePassHour')).toContain('recordQuestFailures(');
    expect(partOf('handlePassHour')).not.toContain('직접 판정에 저장');
  });
});

describe('what the choice says beforehand', () => {
  it('names every Consequence that changes the map or a rule', () => {
    const ids = new Set(AILMENTS.map(row => row.id));
    for (const owner of Object.values(AILMENT_WORLD_OWNERS).filter(id => id !== AILMENT_WORLD_OWNERS.trowelTrouble)) {
      expect(ids.has(owner), owner).toBe(true);
      expect(consequenceAtStake(owner, 'Spring', '숨은 지름길 (Shortcut)'), owner).toMatch(/요\.$/u);
    }
    // p.108: only a Settlement has a regional Service to lose.
    expect(consequenceAtStake(AILMENT_WORLD_OWNERS.herbivorous, 'Spring')).toBe('');
    // p.114: digging a new Path is what a cure does, not what failing does.
    expect(consequenceAtStake(AILMENT_WORLD_OWNERS.trowelTrouble, 'Spring')).toBe('');
  });
  it('reads only the Season it is now (p.107)', () => {
    expect(consequenceAtStake(AILMENT_WORLD_OWNERS.groundhog, 'Summer')).toContain('물물교환');
    expect(consequenceAtStake(AILMENT_WORLD_OWNERS.groundhog, 'Winter')).toContain('식물과 곤충');
  });
  it('tells only what this Season brings when the story comes', () => {
    const both = '봄 또는 여름: 정착지가 동면에 들어갑니다. 바쁩니다. 가을 또는 겨울: 일부는 굶주립니다.';
    expect(thisSeasonOnly(both, 'Spring')).toBe('정착지가 동면에 들어갑니다. 바쁩니다.');
    expect(thisSeasonOnly(both, 'Autumn')).toBe('일부는 굶주립니다.');
    expect(thisSeasonOnly('짓눌림: 너무 늦었습니다.', 'Autumn')).toBe('짓눌림: 너무 늦었습니다.');
  });
  it('says what a wound of one\'s own will cost', () => {
    expect(woundAtStake('BITING_MOOD')).toContain('길드 명성이 1');
    expect(woundAtStake('BEDRIDDEN_COLD')).toContain('3일');
    expect(woundAtStake('MUNCHED')).toContain('길동무');
    expect(woundAtStake(undefined)).toBe('');
  });
});
