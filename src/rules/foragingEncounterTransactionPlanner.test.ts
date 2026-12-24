import { describe, expect, it } from 'vitest';
import { REAGENT_BY_NAME } from './data/reagents';
import type { ForagingEncounterTransactionState } from './foragingEncounterTransactions';
import {
  FORAGING_ENCOUNTER_TRANSACTION_CODES,
  dispatchForagingEncounterTransaction
} from './foragingEncounterTransactionDispatcher';
import {
  planForagingEncounterTransaction,
  type ForagingEncounterPrompt
} from './foragingEncounterTransactionPlanner';

const state = (overrides: Partial<ForagingEncounterTransactionState> = {}): ForagingEncounterTransactionState => ({
  revision: 4,
  reputation: 12,
  trinkets: 2,
  foragingPoints: 3,
  inventory: [],
  patient: null,
  tools: [],
  companions: [],
  conditions: [],
  deliveries: [],
  sainDeClawsQuests: [],
  appliedTransactionIds: [],
  ...overrides
});

const chooseDefaults: ForagingEncounterPrompt = async request => request.defaultValue ?? '';

describe('foraging encounter transaction planner', () => {
  it.each([12, 13])('resolves the saved Queen/King %i as Monarch 12 for the p.162 FAIR bonus', async rawValue => {
    const beech = REAGENT_BY_NAME.get('Beech')!;
    const nuts = beech.preparations.find(part => part.name === 'Nuts' && part.method === 'USED')!;
    const existingState = state({ patient: {
      id: 'patient-1', name: 'Moss', species: 'Badger', status: 'active',
      ailments: [{
        id: 'ailment-1', ailmentId: 'ailment-fond-farewell', severity: 'lesser', timerIds: ['timer-1'],
        conditionIds: [], treatmentHistoryIds: [], status: 'active', instance: 1, repeatIndex: 0,
        specialState: {}, successResolved: false, failureResolved: false, consequenceResolved: false, effectIds: []
      }],
      timers: [{ id: 'timer-1', ailmentInstanceId: 'ailment-1', current: 6, maximum: 8, status: 'active' }],
      conditions: [], treatmentHistory: [], journalEvents: []
    } });
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-forest-10-spring', choiceId: 'follow-your-nose',
      transactionId: `forage:alluring:${rawValue}`, state: existingState,
      secondaryCards: [{ value: rawValue, suit: '♣' }], locationId: 'forest-1',
      calendarDaysTotal: 90, daysMarkedAtEncounterStart: 20, companionCapacity: 1
    }, async () => `${beech.id}|${nuts.id}`);

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    expect(plan.command.input).toMatchObject({ card: { value: 12, suit: '♣' } });
    const result = dispatchForagingEncounterTransaction(plan.command);
    expect(result.status).toBe('resolved');
    expect(result.value?.nextState.patient?.timers[0].current).toBe(5);
    expect(result.value?.nextState.inventory).toHaveLength(1);
    expect(result.value?.nextState.inventory[0]).toMatchObject({ canonicalReagentId: beech.id, preparationId: nuts.id });
    expect(existingState.patient?.timers[0].current).toBe(6);
    expect(existingState.inventory).toEqual([]);
  });

  it('reads the p.186 Investigate card turned after the player asked to look into it', async () => {
    const cards: Array<{ value: number; suit: '♦' }> = [];
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-titan-7', choiceId: 'attend-to-the-remains',
      transactionId: 'forage:remains', state: state(), secondaryCards: cards, locationId: 'ruin-1',
      calendarDaysTotal: 90, daysMarkedAtEncounterStart: 20, companionCapacity: 1,
      locationOptions: [{ value: 'home-1', label: '고향' }]
    }, async request => {
      if (!request.options?.some(option => option.value === 'investigate')) return 'home-1';
      cards.push({ value: 9, suit: '♦' });
      return 'investigate';
    });

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    expect(plan.command.input).toMatchObject({ card: { value: 9, suit: '♦' }, homeLocationId: 'home-1' });
  });

  it('normalizes every saved physical card before storing the p.174 present-hunt targets', async () => {
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-meadow-9-winter', choiceId: 'begin-present-hunt',
      transactionId: 'forage:presents:kings', state: state(),
      secondaryCards: [{ value: 13, suit: '♣' }, { value: 12, suit: '♣' }, { value: 13, suit: '♥' }],
      locationId: 'meadow-1', calendarDaysTotal: 90, daysMarkedAtEncounterStart: 20, companionCapacity: 1
    }, chooseDefaults);

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    const result = dispatchForagingEncounterTransaction(plan.command);
    expect(result.status).toBe('resolved');
    expect(result.value?.nextState.sainDeClawsQuests[0].targetCards).toEqual([
      { value: 12, suit: '♣' }, { value: 12, suit: '♣' }, { value: 12, suit: '♥' }
    ]);
  });

  it('does not invent a mechanical transaction for a narrative sibling choice', async () => {
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-bog-8',
      choiceId: 'do-not-intervene',
      transactionId: 'forage:bog:8',
      state: state(),
      secondaryCards: [],
      locationId: 'bog-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, chooseDefaults);

    expect(plan).toEqual({ status: 'not-applicable' });
  });

  it('requires every already-drawn card before creating a comparison command', async () => {
    const missing = await planForagingEncounterTransaction({
      encounterId: 'foraging-bog-8',
      choiceId: 'vigilante',
      transactionId: 'forage:bog:8',
      state: state(),
      secondaryCards: [{ value: 8, suit: '♥' }],
      locationId: 'bog-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, chooseDefaults);

    expect(missing).toMatchObject({ status: 'invalid' });
    if (missing.status === 'invalid') expect(missing.message).toContain('강도');
  });

  it('plans Log Knocking as one preparation for each distinct physical Part', async () => {
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-forest-6',
      choiceId: 'choose-bug-reagent',
      transactionId: 'forage:log',
      state: state(),
      secondaryCards: [],
      locationId: 'forest-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, chooseDefaults);

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    expect(plan.command.code).toBe(FORAGING_ENCOUNTER_TRANSACTION_CODES.logKnocking);
    const resolution = dispatchForagingEncounterTransaction(plan.command);
    expect(resolution.status).toBe('resolved');
    const rewards = resolution.value?.nextState.inventory || [];
    expect(new Set(rewards.map(item => item.preparationId)).size).toBe(rewards.length);
    expect(rewards.length).toBeGreaterThan(0);
  });

  it('keeps Project Launch reward deferred in the planned transaction', async () => {
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-meadow-9-spring',
      choiceId: 'watch-the-unveiling',
      transactionId: 'forage:project',
      state: state(),
      secondaryCards: [],
      locationId: 'meadow-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, chooseDefaults);

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    const resolution = dispatchForagingEncounterTransaction(plan.command);
    expect(resolution.value?.nextState.reputation).toBe(12);
    expect(resolution.value?.nextState.deliveries).toHaveLength(1);
    expect(resolution.value?.nextState.deliveries[0].status).toBe('pending');
  });

  it('separates Mycophiliacs Beseech from the ordinary calendar branch', async () => {
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-meadow-m-autumn',
      choiceId: 'beseech',
      transactionId: 'forage:mycophiliacs',
      state: state({ reputation: 25 }),
      secondaryCards: [],
      locationId: 'meadow-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 60,
      companionCapacity: 1
    }, chooseDefaults);

    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    expect(plan.command.code).toBe(FORAGING_ENCOUNTER_TRANSACTION_CODES.mycophiliacsBarter);
    expect(dispatchForagingEncounterTransaction(plan.command).status).toBe('resolved');
  });

  it('cancels cleanly before mutating when a genuine player selection is dismissed', async () => {
    const cancel: ForagingEncounterPrompt = async () => null;
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-titan-4',
      choiceId: 'enter-the-chamber',
      transactionId: 'forage:resting-place',
      state: state(),
      secondaryCards: [{ value: 8, suit: '♥' }],
      locationId: 'titan-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, cancel);

    expect(plan).toEqual({ status: 'cancelled' });
  });

  it('offers the p.185 contraption to a full party and asks who goes back to the forest (p.70)', async () => {
    const questions: string[] = [];
    const answers = ['companion', 'newcomer', 'companion', 'old'];
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-titan-4', choiceId: 'enter-the-chamber', transactionId: 'forage:resting-place:full',
      state: state({ companions: [{ instanceId: 'old', companionId: 'beetle', pathsTravelled: 3, seasonsTravelled: 0, usedThisJourney: false, pendingForage: null, pendingForageDraws: 0 }] }),
      secondaryCards: [{ value: 8, suit: '♥' }], locationId: 'titan-1', calendarDaysTotal: 90, daysMarkedAtEncounterStart: 20, companionCapacity: 1
    }, async request => {
      questions.push(request.options!.map(row => row.label)[0]);
      return answers.shift()!;
    });
    expect(questions).toEqual(['성질 고약한 기계장치 동행', '딱정벌레 · 3경로를 함께 걸었어요', '성질 고약한 기계장치 동행', '딱정벌레 · 3경로를 함께 걸었어요']);
    if (plan.status !== 'planned') throw new Error(plan.status);
    expect(dispatchForagingEncounterTransaction(plan.command).value?.nextState.companions.map(row => row.companionId)).toEqual(['cranky-contraption']);
  });

  it('does not ask for a p.185 reward after the printed Club/Spade flight branch', async () => {
    let promptCount = 0;
    const plan = await planForagingEncounterTransaction({
      encounterId: 'foraging-titan-4',
      choiceId: 'enter-the-chamber',
      transactionId: 'forage:resting-place:flee',
      state: state(),
      secondaryCards: [{ value: 8, suit: '♠' }],
      locationId: 'titan-1',
      calendarDaysTotal: 90,
      daysMarkedAtEncounterStart: 20,
      companionCapacity: 1
    }, async request => {
      promptCount += 1;
      return request.defaultValue ?? '';
    });

    expect(promptCount).toBe(0);
    expect(plan.status).toBe('planned');
    if (plan.status !== 'planned') return;
    expect(dispatchForagingEncounterTransaction(plan.command)).toMatchObject({ status: 'resolved' });
  });
});
