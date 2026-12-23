// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';


type Rename = (state: object, patientId: string, ailmentId: string | undefined, name: string, species: string) => {
  patients: Array<{ name: string; species: string; ailments: Array<{ specialState?: Record<string, string> }> }>;
  activeAilment: { patientName: string; species: string };
  patientArchive: Array<{ patientName: string; journalEntryIds: string[] }>;
  journals: Array<{ id: string; title: string; text: string }>;
};
const rename = appFunction<Rename>('renamePatient', {
  localizeCharacterDescriptor: () => '맹금류', patientImpressionLabel: () => '조용한 · 맹금류'
});
const known = (specialState?: object) => ({
  activePatientId: 'p',
  activeAilment: { patientName: '이전', species: '매' },
  patients: [{ id: 'p', name: '이전', species: '매', personality: '조용한', descriptor: 'raptor', ailments: [{ id: 'a', specialState }] }],
  patientArchive: [{ patientId: 'p', patientName: '이전', journalEntryIds: ['met'] }, { patientId: 'q', patientName: '다른 동물', journalEntryIds: ['other'] }],
  journals: [
    { id: 'met', title: '새 환자: 이전', text: '첫인상: 옛 문장\n질환: 추위' },
    { id: 'mine', title: '새 환자: 이전', text: '내가 쓴 글' },
    { id: 'other', title: '새 환자: 다른 동물', text: '첫인상: 그대로' }
  ]
});

describe('patient identity experience', () => {
  it('corrects a name and animal everywhere the app wrote them, and nowhere else', () => {
    const next = rename(known(), 'p', 'a', ' 보리 ', '올빼미');
    expect(next.patients[0]).toMatchObject({ name: '보리', species: '올빼미' });
    expect(next.activeAilment).toEqual({ patientName: '보리', species: '올빼미' });
    expect(next.patientArchive.map(row => row.patientName)).toEqual(['보리', '다른 동물']);
    expect(next.journals.map(row => [row.title, row.text])).toEqual([
      ['새 환자: 보리', '첫인상: 조용한 · 맹금류\n질환: 추위'],
      ['새 환자: 이전', '내가 쓴 글'],
      ['새 환자: 다른 동물', '첫인상: 그대로']
    ]);
  });

  it('lets a Patient go without a name', () => {
    expect(rename(known(), 'p', 'a', '  ', '  ').patients[0]).toMatchObject({ name: '이름을 정하지 않은 동물', species: '맹금류' });
  });

  it('keeps the severity the card, the reputation and the rank each decided visible in words', () => {
    // The sentence itself is written where the cards are read; see PatientArrivalScene for the page.
    expect(partOf('diagnoseArrival')).toMatch(/severityCappedByReputation\s*\? `[^`]*drawnSeverity[^`]*s\.reputation[^`]*appliedSeverity/);
    expect(appSource).not.toContain('>병색의 깊이: {getNaturalSeverityDescription(state.activeAilment.severity)}');
  });

  it('never replaces a cure that is already waiting for thanks', () => {
    const updateState = vi.fn((recipe: (state: object) => object) => recipe(waiting));
    const waiting = { pendingTreatmentReward: { patientId: 'p' }, patients: [{ id: 'p', status: 'active', ailments: [{ id: 'a', status: 'active' }, { id: 'b', status: 'active' }] }] };
    appFunction<(id: string) => void>('selectAilment', { updateState, getActivePatient: () => waiting.patients[0] })('b');
    expect(updateState.mock.results[0].value).toBe(waiting);
  });
});

describe('local-care journey composition', () => {
  it('closes a cured patient hold when the last Scrounging Timer is spent', () => {
    expect(appSource).toContain('const canScrounge = runtime.patient.status === \'cured\' && remaining > 0;');
    expect(appSource).toContain('const keepsActiveTreatmentOpen = patientHasActiveAilments(runtime.patient);');
    expect(appSource).toContain('const activePatientId = keepsActiveTreatmentOpen');
    expect(appSource).toContain('keepsCuredPatientOpen');
  });

  it('always draws the encounter card itself: nobody plays with paper cards beside the app', () => {
    expect(appSource).not.toContain('실물 덱의 조우 카드 사용');
    expect(appSource).not.toContain('<strong>도착지 조우</strong>');
  });
});

describe('treatment settlement', () => {
  it('does not turn a mixed failed/treated case into a cure or Scrounging phase', () => {
    expect(appSource).toContain("const allAilmentsCured = outcome.allAilmentsResolved && nextPatient.status === 'cured';");
    expect(appSource).toContain("treatmentResult: allAilmentsCured ? 'success' : outcome.allAilmentsResolved ? 'failure' : 'pending'");
    expect(appSource).toContain("curedAilmentInThisWilds: !isFixedEncounterRemedy && allAilmentsCured");
    expect(appSource).toContain("scroungingMode: !isFixedEncounterRemedy && allAilmentsCured && remainingTime > 0");
    expect(partOf('settleTreatment')).toMatch(/if \(!outcome\.allAilmentsResolved \|\| \(allAilmentsCured && remainingTime > 0\)\) return \{ next: withArchive \};/);
  });

  it('settles Fire and Iron global Timer expiries before returning to the previous Patient', () => {
    expect(appSource).toContain('applyGlobalActiveTimerCost({');
    expect(appSource).toContain("transactionId: `${fixedSuccessTransactionId}:active-timer-cost`");
    expect(appSource).toContain('for (const expiredPatientId of globalTimerCost.expiredPatientIds)');
    expect(appSource).toContain('`${fixedSuccessTransactionId}:timer-expiry:${expiredPatientId}`');
    expect(appSource).toContain("state.appliedTransactionIds.includes(`${transactionId}:failure`)");
  });
});
