import { describe, expect, it, vi } from 'vitest';
import { putDelveClock, takeDelveClock } from './delveClock';
import { ENCOUNTERS, resolveEncounter } from './index';
import { FORAGING_ENCOUNTER_IDS } from './foragingEncounterTransactions';
import { planForagingEncounterTransaction } from './foragingEncounterTransactionPlanner';
import type { PatientState } from './state';

const delve = (delveId: string, timer = 4, currentStep = 'challenge') => ({ delveId, timer, currentStep }) as Parameters<typeof putDelveClock>[1];
const patient: PatientState = {
  id: 'p', name: '모리', species: '', status: 'active', ailments: [], conditions: [], treatmentHistory: [], journalEvents: [],
  timers: [{ id: 't', ailmentInstanceId: 'a', current: 6, maximum: 8, status: 'active' }]
};
const timersOf = (who: PatientState | null) => who?.timers.map(timer => timer.current);

describe('a Barrow Timer among the Timers an Encounter changes (p.118, 120, 122)', () => {
  it('stands beside the Timers of a Patient, or alone where nobody is ill', () => {
    expect(timersOf(putDelveClock(null, delve('uneasy-sleep')))).toEqual([4]);
    expect(timersOf(putDelveClock(patient, delve('bellies-of-many', 12)))).toEqual([6, 12]);
    expect(timersOf(putDelveClock(null, delve('potent-poison', 3)))).toEqual([3]);
  });

  it('is not there for Timers that count attempts (p.121, p.125), before the Challenge, or without a Delve', () => {
    for (const row of [delve('inside-job'), delve('suitable-furnishings'), delve('uneasy-sleep', 4, 'ready'), null]) {
      expect(putDelveClock(null, row)).toBeNull();
      expect(putDelveClock(patient, row)).toBe(patient);
    }
  });

  it('comes out again as a number, and leaves the Patient as they were', () => {
    expect(takeDelveClock(putDelveClock(patient, delve('uneasy-sleep')))).toEqual({ patient, timer: 4 });
    expect(takeDelveClock(putDelveClock(null, delve('uneasy-sleep')))).toEqual({ patient: null, timer: 4 });
    expect(takeDelveClock(patient)).toEqual({ patient, timer: null });
    expect(takeDelveClock(null)).toEqual({ patient: null, timer: null });
  });

  it('is changed by a printed Encounter like any other Timer (p.174)', () => {
    const settle = (choiceId: string) => takeDelveClock(resolveEncounter({
      transactionId: 'x', encounter: ENCOUNTERS.find(row => row.id === 'foraging-meadow-j-spring')!, choiceId, journalNote: '', journalAcknowledged: true,
      state: {
        reputation: 5, trinkets: 9, calendarDays: 0, foragingPoints: 9, inventory: [], patient: putDelveClock(null, delve('bellies-of-many', 12)),
        movementBlocked: false, conditions: [], appliedEffectIds: []
      }
    }).value!.nextState.patient);
    expect(settle('hedgerow-wandering')).toEqual({ patient: null, timer: 11 });
    expect(settle('greased-paws')).toEqual({ patient: null, timer: 14 });
  });

  it('is chosen without a question when it is the only Timer running, and by name beside others (p.161)', async () => {
    const plan = async (who: PatientState | null) => {
      const prompt = vi.fn(async (request: { options?: Array<{ value: string; label: string }> }) => request.options![0].value);
      const result = await planForagingEncounterTransaction({
        encounterId: FORAGING_ENCOUNTER_IDS.friendInNeed, choiceId: 'help-your-guildmate', transactionId: 'x',
        state: {
          revision: 0, reputation: 5, trinkets: 0, foragingPoints: 0, inventory: [], patient: who, tools: [], companions: [], conditions: [],
          deliveries: [], sainDeClawsQuests: [], appliedTransactionIds: []
        },
        secondaryCards: [{ value: 5, suit: '♥' }], locationId: 'here', calendarDaysTotal: 12, daysMarkedAtEncounterStart: 0, companionCapacity: 1, locationOptions: []
      } as Parameters<typeof planForagingEncounterTransaction>[0], prompt as Parameters<typeof planForagingEncounterTransaction>[1]);
      return { result, asked: prompt.mock.calls.map(([request]) => request.options!.map(row => row.label)).filter(rows => rows.some(row => /시간$/.test(row))) };
    };
    const alone = await plan(putDelveClock(null, delve('uneasy-sleep')));
    expect(alone.result.status).toBe('planned');
    expect(alone.asked).toEqual([]);
    expect((await plan(putDelveClock(patient, delve('uneasy-sleep')))).asked).toEqual([['타이머 1 · 6/8시간', '고분 · 4/4시간']]);
  });
});
