import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';
import { barterMayGoOn } from './furnishings';

describe('Encounter Timer settlement shell integration', () => {
  it('settles every encounter and knitting path through the same recovery adapter', () => {
    expect(appSource).toContain('reconcileUnsettledPatientTimers(next, `${pending.barterId}:social-timer`)');
    expect(appSource).toContain('reconcileUnsettledPatientTimers(next, `${pending.transactionId}:encounter-timer`)');
    expect(appSource).toContain('reconcileUnsettledPatientTimers(next, `${pending.transactionId}:post-foraging-timer`)');
    expect(partOf('handleKnitProject')).toMatch(/return reconcileUnsettledPatientTimers\(\{[\s\S]*\}, `\$\{id\}:knitting-timer`\)/);
    expect(appSource).toContain('reconcileUnsettledPatientTimers(next, `${transaction.id}:manual-encounter-timer`)');
    expect(appSource).toContain('reconcileUnsettledPatientTimers(timerState, transaction.id)');
  });

  it('continues Barter from the settled case instead of restoring pre-penalty snapshots', () => {
    const drawn = vi.fn(() => ({ suit: '♥', value: 9 }));
    const runtimeOf = vi.fn(() => ({}));
    const patient = { id: 'p' };
    const draw = (active: boolean) => appFunction<(settled: object) => void>('drawBarterCard', {
      barterGoesOn: (s: Parameters<typeof barterMayGoOn>[0]) => barterMayGoOn(s, () => active), barterPatientOf: () => patient, toBarterRuntime: runtimeOf, drawPlayingCard: drawn,
      resolveBarterOffer: () => ({ value: null, messages: ['멈춤'] }), setBarterTale: () => undefined, sceneProblem: String
    });
    const settled = { patients: [patient], pendingBarter: { barterId: 'b', patientId: 'p', calculatedBR: 4 } };
    // The street scene ran the Timer out: nothing is drawn for a Patient who is gone.
    draw(false)(settled);
    draw(true)({ ...settled, pendingBarter: null });
    expect(drawn).not.toHaveBeenCalled();
    draw(true)(settled);
    expect(drawn).toHaveBeenCalledOnce();
    expect(runtimeOf).toHaveBeenCalledWith(settled, patient);
  });

  it('recovers pre-fix local, cloud and imported saves and preserves another active case', () => {
    expect(appSource).toContain("reconcileUnsettledPatientTimers(migrated.state, 'recovered-timer-expiry')");
    expect(appSource).toContain('currentPatientId && currentPatientId !== patient.id');
    expect(appSource).toContain('activePatientId: restorePatient.id');
    expect(appSource).toContain("status: 'abandoned',\n          manualResolution: undefined");
    expect(appSource).toContain('const patientIds = currentTimerRecoveryPatientIds({');
    expect(appSource).toContain('for (const patientId of patientIds)');
    expect(appSource).toContain('archiveContext: patientTimerArchiveContext(patient.id, s.patientArchive, {');
  });
});
