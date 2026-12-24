import { delveRunsDown, type BarrowDelveId } from './data/barrows';
import type { PatientState } from './state';

export const DELVE_CLOCK_ID = 'delve-clock';

/**
 * p.118 and p.120 set an Ailment Timer for the Challenge, and p.122 sets one that runs the same way. For the length
 * of one Encounter it stands among the Patient's Timers, so whatever changes those changes it too.
 */
export const putDelveClock = (
  patient: PatientState | null,
  delve: { delveId: BarrowDelveId; timer: number; currentStep: string } | null | undefined
): PatientState | null => {
  if (!delve || delve.currentStep !== 'challenge' || !delveRunsDown(delve.delveId) || delve.timer <= 0) return patient;
  const clock = { id: DELVE_CLOCK_ID, ailmentInstanceId: DELVE_CLOCK_ID, current: delve.timer, maximum: delve.timer, status: 'active' as const };
  return patient ? { ...patient, timers: [...patient.timers, clock] } : {
    id: DELVE_CLOCK_ID, name: '', species: '', status: 'active', ailments: [], timers: [clock], conditions: [], treatmentHistory: [], journalEvents: []
  };
};

/** The Barrow's Timer taken out again; null when it was not there. */
export const takeDelveClock = (patient: PatientState | null): { patient: PatientState | null; timer: number | null } => {
  const clock = patient?.timers.find(timer => timer.id === DELVE_CLOCK_ID);
  if (!patient || !clock) return { patient, timer: null };
  return {
    patient: patient.id === DELVE_CLOCK_ID ? null : { ...patient, timers: patient.timers.filter(timer => timer !== clock) },
    timer: clock.current
  };
};
