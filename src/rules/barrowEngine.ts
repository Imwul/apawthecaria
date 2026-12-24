import { AILMENT_BY_ID } from './data/ailments';
import { BARROW_DELVE_BY_ID, delveCountsAttempts, findBarrowDelve, isPotentPoisonPart, type BarrowDelveId, type BehemothClass } from './data/barrows';
import { GIFT_TOOLS, TOOL_BY_ID } from './data/tools';
import { REAGENT_BY_ID, REAGENTS } from './data/reagents';
import { getRuleCardValue, type RuleCard } from './cards';
import type { EngineInventoryItem, EngineJournalEvent, TravelGraphNode } from './gameplay';
import type { CompanionState } from './data/mobility';
import type { CardSuit, RuleTag } from './types';
import { resolvePatient } from './engine';
import { areToolForagingPointsSuppressed } from './encounterConditionRuntime';
import { resolveToolEffects, type CanonicalToolState } from './toolEngine';
import { consumeItems } from './treatmentEngine';
import { createPatientArchiveRecord, upsertPatientArchive, type CanonicalPatientArchiveRecord } from './archiveEngine';
import type { PatientState } from './state';

export interface DelveItemSelection {
  itemId: string;
  reagentId: string;
  preparationId: string;
  sourceTransactionId: string;
}

export interface CanonicalBarrowRecord {
  id: string;
  name: string;
  behemothClass: BehemothClass;
  locationId: string;
  removed: boolean;
}

export interface BarrowDelveState {
  delveId: BarrowDelveId;
  barrowId: string;
  sourcePage: number;
  currentStep: 'ready' | 'challenge' | 'awaiting-choice' | 'resolved' | 'failed' | 'fled';
  challengeSuit: CardSuit;
  cards: Array<{ value?: number; suit?: CardSuit; ruleValue?: number }>;
  requirements: string[];
  selectedItems: DelveItemSelection[];
  timer: number;
  progress: number;
  unresolvedChoices: string[];
  mandatoryEffects: string[];
  reward: { trinkets: number; reputation: number; toolId?: string; carry?: number };
  failure: { code: string; description: string } | null;
  fleeState: { available: boolean; costDays: number; nextMoveSpeed: number };
  appliedEffectIds: string[];
  removedFromMap: boolean;
  journalEntries: string[];
  requiredRarities: number[];
  ailmentId: string | null;
}

export interface BarrowRuntimeState {
  currentLocationId: string;
  calendarDays: number;
  reputation: number;
  trinkets: number;
  carry: number;
  speed: number;
  inventory: EngineInventoryItem[];
  companions: CompanionState[];
  graph: Record<string, TravelGraphNode>;
  barrows: CanonicalBarrowRecord[];
  activeDelve: BarrowDelveState | null;
  movementBlocked: boolean;
  needsLocalHelp: boolean;
  nextMoveSpeedOverride: number | null;
  pursuit: { headStart: number; minimumPaths: number } | null;
  journeyEnded: boolean;
  appliedTransactionIds: string[];
  journalEvents: EngineJournalEvent[];
  patients?: PatientState[];
  activePatientId?: string | null;
  patientArchive?: CanonicalPatientArchiveRecord[];
  archiveContext?: {
    location: string;
    encounteredAt: number;
    resolvedAt: number;
    sourceJourneyId: string | null;
  };
  startingForagingPoints?: number;
}

export interface BarrowResolution {
  status: 'resolved' | 'manual' | 'invalid';
  value: BarrowRuntimeState | null;
  messages: string[];
}

const journal = (
  id: string,
  title: string,
  text: string,
  authorship: EngineJournalEvent['authorship'] = 'system'
): EngineJournalEvent => ({
  id,
  type: 'encounter',
  title,
  text,
  authorship,
  playerMemory: authorship === 'player' ? text : undefined
});
const removeBarrow = (state: BarrowRuntimeState, barrowId: string) => ({
  ...state,
  barrows: state.barrows.map(row => row.id === barrowId ? { ...row, removed: true } : row)
});

const commit = (transactionId: string, next: BarrowRuntimeState): BarrowRuntimeState => ({
  ...next,
  appliedTransactionIds: [...next.appliedTransactionIds, transactionId]
});

const transactionError = (transactionId: string, state: BarrowRuntimeState) => !transactionId
  ? 'Barrow action requires a transaction ID.'
  : state.appliedTransactionIds.includes(transactionId)
    ? 'This Barrow transaction has already been applied.'
    : null;

export const startBarrowDelve = (input: {
  transactionId: string;
  state: BarrowRuntimeState;
  barrowId: string;
  suit: CardSuit;
  journalNote: string;
}): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  if (input.state.activeDelve) return { status: 'invalid', value: null, messages: ['Finish the active Delve first.'] };
  const barrow = input.state.barrows.find(row => row.id === input.barrowId && !row.removed);
  if (!barrow || barrow.locationId !== input.state.currentLocationId) return { status: 'invalid', value: null, messages: ['The selected Barrow is not active at the current Location.'] };
  const definition = findBarrowDelve(barrow.behemothClass, input.suit);
  if (!definition) return { status: 'invalid', value: null, messages: ['No Delve matches this Behemoth and suit.'] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Starting a Delve requires a journal note.'] };
  const activeDelve: BarrowDelveState = {
    delveId: definition.id,
    barrowId: barrow.id,
    sourcePage: definition.sourcePage,
    currentStep: 'ready',
    challengeSuit: input.suit,
    cards: [{ suit: input.suit }],
    requirements: definition.requiredTags.map(row => `${row.tag} ${row.value}${row.count ? ` x${row.count}` : ''}`),
    selectedItems: [],
    timer: definition.initialTimer,
    progress: 0,
    unresolvedChoices: [],
    mandatoryEffects: [],
    reward: { trinkets: 0, reputation: 0 },
    failure: null,
    fleeState: { available: true, costDays: 1, nextMoveSpeed: 1 },
    appliedEffectIds: [],
    removedFromMap: false,
    journalEntries: [`${input.transactionId}:journal`],
    requiredRarities: [],
    ailmentId: null
  };
  const next = { ...input.state, activeDelve, movementBlocked: true, needsLocalHelp: false, journalEvents: [...input.state.journalEvents, journal(`${input.transactionId}:journal`, definition.name, input.journalNote, 'player')] };
  return { status: 'resolved', value: commit(input.transactionId, next), messages: [] };
};

export const beginBarrowChallenge = (transactionId: string, state: BarrowRuntimeState): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  if (!state.activeDelve || state.activeDelve.currentStep !== 'ready') return { status: 'invalid', value: null, messages: ['The Delve is not ready to begin.'] };
  const activeDelve = { ...state.activeDelve, currentStep: 'challenge' as const, fleeState: { ...state.activeDelve.fleeState, available: false } };
  const definition = BARROW_DELVE_BY_ID.get(activeDelve.delveId)!;
  return {
    status: 'resolved',
    value: commit(transactionId, {
      ...state,
      activeDelve,
      journalEvents: [...state.journalEvents, journal(`${transactionId}:journal`, `${definition.name}: Challenge`, definition.challenge)]
    }),
    messages: []
  };
};

export const fleeBarrowDelve = (transactionId: string, state: BarrowRuntimeState, journalNote: string): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.currentStep !== 'ready' || !delve.fleeState.available) return { status: 'invalid', value: null, messages: ['Flee is only available before starting the Challenge.'] };
  if (!journalNote.trim()) return { status: 'invalid', value: null, messages: ['Flee requires a journal note.'] };
  const next = {
    ...state,
    calendarDays: state.calendarDays + 1,
    activeDelve: null,
    movementBlocked: false,
    needsLocalHelp: false,
    nextMoveSpeedOverride: 1,
    journalEvents: [...state.journalEvents, journal(`${transactionId}:journal`, 'Fled the Barrow', journalNote, 'player')]
  };
  return { status: 'resolved', value: commit(transactionId, next), messages: [] };
};

const selectedPreparations = (state: BarrowRuntimeState, selections: DelveItemSelection[]) => selections.map(selection => {
  const item = state.inventory.find(row => row.id === selection.itemId && row.canonicalReagentId === selection.reagentId && row.preparationId === selection.preparationId);
  const reagent = REAGENT_BY_ID.get(selection.reagentId);
  const preparation = reagent?.preparations.find(row => row.id === selection.preparationId);
  return item && reagent && preparation ? { selection, item, reagent, preparation } : null;
}).filter((row): row is NonNullable<typeof row> => Boolean(row));

const handedOver = (selections: readonly DelveItemSelection[]) => selections.reduce<Record<string, number>>(
  (counts, row) => ({ ...counts, [row.itemId]: (counts[row.itemId] || 0) + 1 }), {}
);
/** Every selection is one piece that is really there, also out of a stack. */
const selectionsExist = (state: BarrowRuntimeState, selections: DelveItemSelection[]) =>
  selectedPreparations(state, selections).length === selections.length
  && Object.entries(handedOver(selections)).every(([id, count]) => count <= Math.max(1, state.inventory.find(row => row.id === id)?.quantity ?? 1));

const tagCount = (state: BarrowRuntimeState, selections: DelveItemSelection[], tag: RuleTag, threshold: number) => selectedPreparations(state, selections).filter(row => row.preparation.tags.some(value => value.tag === tag && value.value >= threshold)).length;
const tagTotal = (state: BarrowRuntimeState, selections: DelveItemSelection[], tag: RuleTag) => selectedPreparations(state, selections).reduce((sum, row) => sum + row.preparation.tags.filter(value => value.tag === tag).reduce((part, value) => part + value.value, 0), 0);

const consumeSelections = (inventory: EngineInventoryItem[], selections: DelveItemSelection[]) =>
  consumeItems(inventory, selections.map(row => row.itemId), 1, handedOver(selections)).inventory;

/** One visit to a Barrow; the same Barrow entered on a later Journey is another. */
export const delveRunId = (delve: Pick<BarrowDelveState, 'barrowId' | 'journalEntries'>): string => delve.journalEntries?.[0] || delve.barrowId;

/** p.125: the five Reagents are known and still being gathered. */
export const furnishingsUnderWay = (delve: Pick<BarrowDelveState, 'delveId' | 'currentStep' | 'requiredRarities'> | null | undefined): boolean =>
  delve?.delveId === 'suitable-furnishings' && delve.currentStep === 'challenge' && delve.requiredRarities?.length === 5;

/** p.125: what the Behemoth gives for all five, by the hours they took. */
export const suitableFurnishingsReward = (timer: number): { trinkets: number; reputation: number; days: number } =>
  timer < 10 ? { trinkets: 10, reputation: 5, days: 1 } : timer < 20 ? { trinkets: 7, reputation: 0, days: 1 } : { trinkets: 1, reputation: 0, days: 2 };

/** p.125 is the one Challenge that counts Bartering attempts as well. */
export const resolveBarrowBarterAttempt = (transactionId: string, state: BarrowRuntimeState): BarrowResolution =>
  state.activeDelve?.delveId === 'suitable-furnishings' ? countAttempt(transactionId, state, 'Bartering')
    : { status: 'invalid', value: null, messages: ['This Delve does not use Bartering attempts.'] };

/**
 * `hours` is what the search takes by p.33: 1, and 1 more for every Part after the first. It is 0 for the search
 * that made the Remedy possible, which is created before any Timer decreases.
 */
export const resolveBarrowForageAttempt = (transactionId: string, state: BarrowRuntimeState, hours = 1): BarrowResolution =>
  countAttempt(transactionId, state, 'Foraging', hours);

/** The hour at which one more attempt ends the Challenge (p.118, 120, 121, 122). */
const LAST_HOUR: Partial<Record<BarrowDelveId, number>> = { 'uneasy-sleep': 1, 'bellies-of-many': 1, 'potent-poison': 1, 'inside-job': 9 };

/** Where nothing can be Foraged any more, the hours left simply pass and the printed end of the Timer follows. */
export const waitOutBarrowDelve = (transactionId: string, state: BarrowRuntimeState): BarrowResolution => {
  const delve = state.activeDelve;
  const lastHour = delve && LAST_HOUR[delve.delveId];
  if (!delve || !lastHour || (delve.delveId === 'potent-poison' && delve.timer === 0)) return { status: 'invalid', value: null, messages: ['This Delve has no time left to wait out.'] };
  return countAttempt(transactionId, { ...state, activeDelve: { ...delve, timer: lastHour } }, 'Waiting');
};

/** Not in the rulebook: p.125 prints no way out. No reward, the two Days of its worst outcome, and the Barrow stays (p.116). */
const FURNISHINGS_GIVEN_UP_DAYS = 2;
export const abandonSuitableFurnishings = (transactionId: string, state: BarrowRuntimeState, journalNote: string): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  if (state.activeDelve?.delveId !== 'suitable-furnishings' || state.activeDelve.currentStep !== 'challenge' || !journalNote.trim()) {
    return { status: 'invalid', value: null, messages: ['Suitable Furnishings is not under way.'] };
  }
  return { status: 'resolved', value: commit(transactionId, {
    ...state,
    calendarDays: state.calendarDays + FURNISHINGS_GIVEN_UP_DAYS,
    activeDelve: null,
    movementBlocked: false,
    journalEvents: [...state.journalEvents, journal(`${transactionId}:journal`, 'Suitable Furnishings: Given Up', journalNote, 'player')]
  }), messages: [] };
};

const countAttempt = (transactionId: string, state: BarrowRuntimeState, kind: 'Foraging' | 'Bartering' | 'Waiting', hours = 1): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.currentStep !== 'challenge') return { status: 'invalid', value: null, messages: ['No active Barrow Challenge.'] };
  let timer = delve.timer;
  if (['uneasy-sleep', 'bellies-of-many', 'potent-poison'].includes(delve.delveId)) timer = Math.max(0, timer - Math.max(0, hours));
  // p.121, p.125: "add 1 to it for each attempt", whatever was gathered.
  else if (delveCountsAttempts(delve.delveId)) timer += 1;
  else return { status: 'invalid', value: null, messages: ['This Delve does not use Foraging attempts.'] };
  let currentStep: BarrowDelveState['currentStep'] = delve.currentStep;
  let failure = delve.failure;
  let next: BarrowRuntimeState = { ...state, activeDelve: { ...delve, timer, progress: delve.progress + 1 } };
  if (delve.delveId === 'uneasy-sleep' && timer === 0) {
    currentStep = 'failed';
    failure = { code: 'BEHEMOTH_PURSUIT', description: 'The Behemoth wakes and pursues the apothecary.' };
    next = { ...next, activeDelve: null, movementBlocked: false, pursuit: { headStart: 2, minimumPaths: 3 } };
  } else if (delve.delveId === 'bellies-of-many' && timer === 0) {
    currentStep = 'failed';
    failure = { code: 'BANQUET_TIMER_ZERO', description: 'The banquet was incomplete when its Timer reached 0.' };
    next = { ...next, activeDelve: null, movementBlocked: false, calendarDays: next.calendarDays + 2 };
  } else if (delve.delveId === 'inside-job' && timer >= 10) {
    currentStep = 'failed';
    failure = { code: 'TIMER_TEN', description: 'The plot happens before the concoction is finished.' };
    next = { ...next, activeDelve: null, movementBlocked: false, calendarDays: next.calendarDays + 1 };
  }
  if (next.activeDelve) next = { ...next, activeDelve: { ...next.activeDelve, currentStep, failure } };
  next = {
    ...next,
    journalEvents: [...next.journalEvents, journal(
      `${transactionId}:journal`,
      failure ? `${BARROW_DELVE_BY_ID.get(delve.delveId)!.name}: Failed` : `${BARROW_DELVE_BY_ID.get(delve.delveId)!.name}: Attempt`,
      failure?.description || (kind === 'Waiting' ? 'Waited until the Timer ran out.' : `${kind} attempt recorded; Timer is now ${timer}.`)
    )]
  };
  return { status: 'resolved', value: commit(transactionId, next), messages: failure ? [failure.description] : [] };
};

/** p.119: "bonuses from Tools, Familiar's, etc, apply for each card". Only what adds to a gain is one (p.66 Silver Sickle). */
export const collapsedEntrancePointBonus = (tools: CanonicalToolState[], conditions: readonly string[]): number =>
  areToolForagingPointsSuppressed(conditions) ? 0
    : resolveToolEffects({ transactionId: 'collapsed-entrance', phase: 'barrow', trigger: 'forage', tools, rulesetId: 'original-1e-3p' }).foragingPoints;

export const drawCollapsedEntranceCard = (transactionId: string, state: BarrowRuntimeState, card: RuleCard, pointBonus = 0): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.delveId !== 'collapsed-entrance' || delve.currentStep !== 'challenge') return { status: 'invalid', value: null, messages: ['Collapsed Entrance is not active.'] };
  const value = getRuleCardValue(card, 'delve') + Math.max(0, pointBonus);
  const previous = delve.progress;
  const progress = previous + value;
  const timer = delve.timer + 1;
  const trinkets = (previous < 15 && progress >= 15 ? 1 : 0) + (previous < 50 && progress >= 50 ? 10 : 0);
  const reputation = previous < 30 && progress >= 30 ? 5 : 0;
  let next: BarrowRuntimeState = { ...state, trinkets: state.trinkets + trinkets, reputation: state.reputation + reputation };
  const cards = [...delve.cards, { value: typeof card === 'number' ? card : 'value' in card ? card.value : card.val, ruleValue: value }];
  if (progress >= 50) {
    next = removeBarrow(next, delve.barrowId);
    next = {
      ...next,
      calendarDays: next.calendarDays + Math.floor(timer / 4),
      activeDelve: null,
      movementBlocked: false,
      journalEvents: [...next.journalEvents, journal(`${transactionId}:journal`, 'Collapsed Entrance: Bedchambers', `Reached 50 FP after ${timer} draws and completed the Delve.`)]
    };
  } else next = { ...next, activeDelve: { ...delve, progress, timer, cards, reward: { ...delve.reward, trinkets: delve.reward.trinkets + trinkets, reputation: delve.reward.reputation + reputation } } };
  return { status: 'resolved', value: commit(transactionId, next), messages: [] };
};

export const bidFarewellCollapsedEntrance = (transactionId: string, state: BarrowRuntimeState, journalNote = 'Bid farewell and continued the Journey.'): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.delveId !== 'collapsed-entrance') return { status: 'invalid', value: null, messages: ['Collapsed Entrance is not active.'] };
  const hasPlayerNote = Boolean(journalNote.trim() && journalNote.trim() !== 'Bid farewell and continued the Journey.');
  const next = {
    ...state,
    calendarDays: state.calendarDays + Math.floor(delve.timer / 4),
    activeDelve: null,
    movementBlocked: false,
    journalEvents: [...state.journalEvents, journal(
      `${transactionId}:journal`,
      'Collapsed Entrance: Bid Farewell',
      hasPlayerNote ? journalNote : 'Bid farewell and continued the Journey.',
      hasPlayerNote ? 'player' : 'system'
    )]
  };
  return { status: 'resolved', value: commit(transactionId, next), messages: [] };
};

const finishSuccessfulDelve = (transactionId: string, state: BarrowRuntimeState, delve: BarrowDelveState, updates: Partial<BarrowRuntimeState>, note: string) => {
  let next = removeBarrow({ ...state, ...updates }, delve.barrowId);
  next = { ...next, activeDelve: null, movementBlocked: false, journalEvents: [...next.journalEvents, journal(`${transactionId}:journal`, BARROW_DELVE_BY_ID.get(delve.delveId)!.name, note, 'player')] };
  return commit(transactionId, next);
};

export const submitBarrowRemedy = (input: { transactionId: string; state: BarrowRuntimeState; selections: DelveItemSelection[]; moveTargetId?: string; journalNote: string }): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = input.state.activeDelve;
  if (!delve || !['uneasy-sleep', 'bellies-of-many', 'inside-job'].includes(delve.delveId)) return { status: 'invalid', value: null, messages: ['This Delve does not accept a Remedy.'] };
  if (!selectionsExist(input.state, input.selections)) return { status: 'invalid', value: null, messages: ['Every selected Part must exist in Inventory with canonical identity.'] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Resolving a Delve requires a journal note.'] };
  if (delve.delveId === 'uneasy-sleep' && tagTotal(input.state, input.selections, 'SLEEP') < 6) return { status: 'invalid', value: null, messages: ['Soporific Incense requires SLEEP 6.'] };
  if (delve.delveId === 'bellies-of-many') {
    const valid = tagCount(input.state, input.selections, 'JOY', 2) >= 1
      && tagCount(input.state, input.selections, 'STOMACH', 2) >= 2
      && tagCount(input.state, input.selections, 'NERVES', 2) >= 1
      && tagCount(input.state, input.selections, 'SENSES', 3) >= 1
      && tagCount(input.state, input.selections, 'MOOD', 2) >= 1;
    if (!valid) return { status: 'invalid', value: null, messages: ['The banquet requires JOY 2, two STOMACH 2 Parts, NERVES 2, SENSES 3, and MOOD 2.'] };
  }
  if (delve.delveId === 'inside-job' && (tagTotal(input.state, input.selections, 'SLEEP') < 4 || tagTotal(input.state, input.selections, 'FOUL') < 8)) {
    return { status: 'invalid', value: null, messages: ['Nefarious Concoction requires SLEEP 4 and FOUL 8.'] };
  }
  const inventory = consumeSelections(input.state.inventory, input.selections);
  if (delve.delveId === 'uneasy-sleep') {
    const target = input.moveTargetId;
    if (!target || !input.state.graph[input.state.currentLocationId]?.edges.some(edge => edge.to === target)) return { status: 'invalid', value: null, messages: ['Uneasy Sleep success must move exactly 1 Path away.'] };
    const reward = input.state.carry * 3;
    const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory, trinkets: input.state.trinkets + reward, calendarDays: input.state.calendarDays + 1, currentLocationId: target }, input.journalNote);
    return { status: 'resolved', value, messages: [] };
  }
  if (delve.delveId === 'bellies-of-many') {
    const thingamabob: EngineInventoryItem = { id: `${input.transactionId}:artifact`, name: 'Titan-seeking Artefact', type: 'item', weight: 1 };
    const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory: [...inventory, thingamabob], calendarDays: input.state.calendarDays + 1 }, input.journalNote);
    return { status: 'resolved', value, messages: [] };
  }
  const reward = Math.max(0, 20 - delve.timer);
  const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory, trinkets: input.state.trinkets + reward, calendarDays: input.state.calendarDays + 1 }, input.journalNote);
  return { status: 'resolved', value, messages: [] };
};

export const warnOthersInsideJob = (transactionId: string, state: BarrowRuntimeState, journalNote: string): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.delveId !== 'inside-job' || !journalNote.trim()) return { status: 'invalid', value: null, messages: ['Inside Job and a journal note are required.'] };
  const value = finishSuccessfulDelve(transactionId, state, delve, { speed: Math.max(0, state.speed - 1), carry: Math.max(0, state.carry - 1) }, journalNote);
  return { status: 'resolved', value, messages: [] };
};

export const drawPilferCard = (transactionId: string, state: BarrowRuntimeState, card: RuleCard, escapeItemIds: string[] = []): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.delveId !== 'pilfer-unnoticed' || delve.currentStep !== 'challenge') return { status: 'invalid', value: null, messages: ['Pilfer Unnoticed is not active.'] };
  const value = getRuleCardValue(card, 'delve');
  const total = delve.progress + value;
  const cards = [...delve.cards, { value: typeof card === 'number' ? card : 'value' in card ? card.value : card.val, ruleValue: value }];
  if (total <= 21) return { status: 'resolved', value: commit(transactionId, { ...state, activeDelve: { ...delve, progress: total, cards } }), messages: [] };
  const selected = state.inventory.filter(item => escapeItemIds.includes(item.id));
  const crossbow = selected.find(item => item.canonicalToolId === 'crossbow');
  const bolts = selected.find(item => item.canonicalToolId === 'bolts');
  const contraption = state.companions.find(row => row.companionId === 'cranky-contraption');
  const escapedWithCrossbow = Boolean(crossbow && bolts);
  const escapedWithCompanion = !escapedWithCrossbow && Boolean(contraption);
  const escaped = escapedWithCrossbow || escapedWithCompanion;
  const inventory = escapedWithCrossbow ? state.inventory.filter(item => item.id !== bolts!.id) : state.inventory;
  const companions = escapedWithCompanion ? state.companions.filter(row => row.instanceId !== contraption!.instanceId) : state.companions;
  const next = {
    ...state,
    inventory,
    companions,
    activeDelve: null,
    movementBlocked: false,
    calendarDays: escaped ? state.calendarDays + 1 : state.calendarDays,
    journeyEnded: !escaped,
    journalEvents: [...state.journalEvents, journal(
      `${transactionId}:journal`,
      escaped ? 'Pilfer Unnoticed: Escaped' : 'Pilfer Unnoticed: Journey Ended',
      escapedWithCrossbow ? 'Used a Crossbow and discarded one Bolts instance.' : escapedWithCompanion ? 'Sacrificed the Cranky Contraption to escape.' : 'No Tool or Benefit could prevent the fatal outcome.'
    )]
  };
  return { status: escaped ? 'resolved' : 'manual', value: commit(transactionId, next), messages: escaped ? [] : ['The Journey ends unless a specific Tool or Benefit permits escape.'] };
};

export const standPilfer = (input: { transactionId: string; state: BarrowRuntimeState; selectedToolId?: string; journalNote: string }): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = input.state.activeDelve;
  if (!delve || delve.delveId !== 'pilfer-unnoticed' || delve.progress > 21 || delve.progress < 1) return { status: 'invalid', value: null, messages: ['A valid Pilfer total from 1 to 21 is required.'] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Escaping the Barrow requires a journal note.'] };
  const exact = delve.progress === 21;
  if (exact && (!input.selectedToolId || !GIFT_TOOLS.some(tool => tool.id === input.selectedToolId))) return { status: 'invalid', value: null, messages: ['A total of 21 grants one real Tool choice.'] };
  const tool = exact ? TOOL_BY_ID.get(input.selectedToolId!)! : null;
  const toolItem: EngineInventoryItem[] = tool ? [{ id: `${input.transactionId}:tool`, name: tool.canonicalName, type: 'tool', weight: tool.weight, canonicalToolId: tool.id }] : [];
  const reward = exact ? 15 : Math.floor(delve.progress / 2);
  const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory: [...input.state.inventory, ...toolItem], trinkets: input.state.trinkets + reward, calendarDays: input.state.calendarDays + 1 }, input.journalNote);
  return { status: 'resolved', value, messages: [] };
};

export const diagnoseBuildingTrust = (transactionId: string, state: BarrowRuntimeState, ailmentId: string): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  const ailment = AILMENT_BY_ID.get(ailmentId);
  if (!delve || delve.delveId !== 'building-trust' || !ailment || ailment.severity !== 'intermediate') {
    return { status: 'invalid', value: null, messages: ['Building Trust requires one drawn Intermediate Ailment.'] };
  }
  if (state.activePatientId) return { status: 'invalid', value: null, messages: ['Finish the active Patient before diagnosing the Barrow community.'] };
  const patientResult = resolvePatient({ id: `${transactionId}:patient`, name: '고분의 주민', species: '고분 공동체', ailmentIds: [ailmentId] });
  if (!patientResult.value) return { status: 'invalid', value: null, messages: patientResult.messages };
  const patient = { ...patientResult.value, foragingPoints: Math.max(0, state.startingForagingPoints || 0) };
  const patients = [...(state.patients || []).filter(row => row.id !== patient.id), patient];
  return {
    status: 'resolved',
    value: commit(transactionId, {
      ...state,
      patients,
      activePatientId: patient.id,
      activeDelve: { ...delve, ailmentId },
      journalEvents: [...state.journalEvents, journal(`${transactionId}:journal`, 'Building Trust: Diagnosis', `${patient.name} was diagnosed with ${ailment.canonicalName}.`)]
    }),
    messages: []
  };
};

export const resolveBuildingTrust = (input: { transactionId: string; state: BarrowRuntimeState; success: boolean; trinketEquivalent?: number; journalNote: string }): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = input.state.activeDelve;
  if (!delve || delve.delveId !== 'building-trust' || !delve.ailmentId || !input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Building Trust requires its Ailment result and a journal note.'] };
  const patient = (input.state.patients || []).find(row => row.id === input.state.activePatientId)
    || (input.state.patients || []).find(row => row.species === '고분 공동체' && row.ailments.some(ailment => ailment.ailmentId === delve.ailmentId));
  if (!patient) return { status: 'invalid', value: null, messages: ['Building Trust requires its canonical Patient.'] };
  if (input.success && patient.ailments.some(ailment => ailment.status === 'active')) return { status: 'invalid', value: null, messages: ['Treat the Barrow Patient before resolving Building Trust as a success.'] };
  const resolvedPatient: PatientState = input.success
    ? { ...patient, status: 'cured' }
    : {
        ...patient,
        status: 'failed',
        ailments: patient.ailments.map(ailment => ailment.status === 'active' ? { ...ailment, status: 'failed', failureResolved: true, consequenceResolved: true } : ailment),
        timers: patient.timers.map(timer => timer.status === 'active' ? { ...timer, status: 'stopped' } : timer)
      };
  const existingArchive = (input.state.patientArchive || []).find(row => row.patientId === patient.id || row.caseId === patient.id);
  const trinketEquivalent = input.success ? Math.max(0, input.trinketEquivalent ?? existingArchive?.reward.trinkets ?? 0) : 0;
  const context = input.state.archiveContext;
  const archive = context ? createPatientArchiveRecord({
    caseId: resolvedPatient.id,
    patient: resolvedPatient,
    location: context.location,
    encounteredAt: existingArchive?.encounteredAt || context.encounteredAt,
    treatedAt: context.resolvedAt,
    treatmentResult: input.success ? 'success' : 'failure',
    reward: input.success ? { trinkets: trinketEquivalent, reputation: trinketEquivalent } : undefined,
    penalty: input.success ? undefined : { reputation: 0 },
    specialEffects: [input.journalNote],
    journalEntryIds: [`${input.transactionId}:journal`],
    sourceJourneyId: context.sourceJourneyId,
    transactionIds: [input.transactionId]
  }) : null;
  let graph = Object.fromEntries(Object.entries(input.state.graph).map(([id, node]) => [id, { ...node, edges: node.edges.map(edge => ({ ...edge })) }]));
  if (input.success && graph[input.state.currentLocationId]) graph[input.state.currentLocationId] = { ...graph[input.state.currentLocationId], locationType: 'Settlement' };
  const updates: Partial<BarrowRuntimeState> = input.success
    ? {
        graph,
        trinkets: Math.max(0, input.state.trinkets - trinketEquivalent),
        reputation: input.state.reputation + trinketEquivalent
      }
    : { calendarDays: input.state.calendarDays + 1 };
  const value = finishSuccessfulDelve(input.transactionId, input.state, delve, {
    ...updates,
    patients: (input.state.patients || []).map(row => row.id === resolvedPatient.id ? resolvedPatient : row),
    activePatientId: null,
    patientArchive: archive ? upsertPatientArchive(input.state.patientArchive || [], archive) : input.state.patientArchive
  }, input.journalNote);
  return { status: 'resolved', value, messages: [] };
};

/** p.125 asks for "reagents that can be Foraged or Bartered for with Base Rarities equal to the drawn cards"; other cards name nothing. */
export const FURNISHING_RARITIES: ReadonlySet<number> = new Set(REAGENTS.filter(reagent => reagent.type !== 'TITAN'
  || (Object.values(reagent.regionAvailability).some(row => row !== 'Unavailable') && Object.values(reagent.seasonAvailability).some(row => row !== 'Unavailable'))
).map(reagent => reagent.baseRarity));

const storedDelveCard = (card: RuleCard) => ({ value: typeof card === 'number' ? card : 'value' in card ? card.value : card.val, ruleValue: getRuleCardValue(card, 'delve') });

export const drawSuitableFurnishings = (transactionId: string, state: BarrowRuntimeState, cards: RuleCard[]): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!delve || delve.delveId !== 'suitable-furnishings' || cards.length !== 5) return { status: 'invalid', value: null, messages: ['Suitable Furnishings requires exactly five cards.'] };
  const requiredRarities = cards.map(card => getRuleCardValue(card, 'delve'));
  if (requiredRarities.some(rarity => !FURNISHING_RARITIES.has(rarity))) return { status: 'invalid', value: null, messages: ['Every card must match the Base Rarity of a Reagent.'] };
  const storedCards = cards.map(storedDelveCard);
  return { status: 'resolved', value: commit(transactionId, { ...state, activeDelve: { ...delve, requiredRarities, cards: [...delve.cards, ...storedCards] } }), messages: [] };
};

/** Puts new cards in the place of those nothing can answer; the other cards and the Timer stay. */
export const redrawSuitableFurnishings = (transactionId: string, state: BarrowRuntimeState, drawn: ReadonlyArray<{ index: number; card: RuleCard }>): BarrowResolution => {
  const error = transactionError(transactionId, state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = state.activeDelve;
  if (!furnishingsUnderWay(delve) || drawn.length === 0
    || drawn.some(row => !(row.index in delve!.requiredRarities) || !FURNISHING_RARITIES.has(getRuleCardValue(row.card, 'delve')))) {
    return { status: 'invalid', value: null, messages: ['Every card must match the Base Rarity of a Reagent.'] };
  }
  const requiredRarities = delve!.requiredRarities.map((rarity, index) => {
    const again = drawn.find(row => row.index === index);
    return again ? getRuleCardValue(again.card, 'delve') : rarity;
  });
  return { status: 'resolved', value: commit(transactionId, { ...state, activeDelve: { ...delve!, requiredRarities, cards: [...delve!.cards, ...drawn.map(row => storedDelveCard(row.card))] } }), messages: [] };
};

export const resolveSuitableFurnishings = (input: { transactionId: string; state: BarrowRuntimeState; selections: DelveItemSelection[]; journalNote: string }): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = input.state.activeDelve;
  if (!delve || delve.delveId !== 'suitable-furnishings' || delve.requiredRarities.length !== 5 || input.selections.length !== 5) return { status: 'invalid', value: null, messages: ['Suitable Furnishings requires five ordered Reagents.'] };
  const rows = selectedPreparations(input.state, input.selections);
  if (!selectionsExist(input.state, input.selections) || rows.some((row, index) => row.reagent.baseRarity !== delve.requiredRarities[index])) return { status: 'invalid', value: null, messages: ['Each Reagent Base Rarity must match its card in draw order.'] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Suitable Furnishings requires a journal note.'] };
  const reward = suitableFurnishingsReward(delve.timer);
  const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory: consumeSelections(input.state.inventory, input.selections), trinkets: input.state.trinkets + reward.trinkets, reputation: input.state.reputation + reward.reputation, calendarDays: input.state.calendarDays + reward.days }, input.journalNote);
  return { status: 'resolved', value, messages: [] };
};

export const resolvePotentPoison = (input: { transactionId: string; state: BarrowRuntimeState; selections: DelveItemSelection[]; card: RuleCard; journalNote: string }): BarrowResolution => {
  const error = transactionError(input.transactionId, input.state);
  if (error) return { status: 'invalid', value: null, messages: [error] };
  const delve = input.state.activeDelve;
  if (!delve || delve.delveId !== 'potent-poison' || delve.timer !== 0) return { status: 'invalid', value: null, messages: ['Potent Poison resolves when its Timer reaches 0.'] };
  const rows = selectedPreparations(input.state, input.selections);
  const identities = new Set(rows.map(row => row.reagent.id));
  if (!selectionsExist(input.state, input.selections) || rows.some(row => !isPotentPoisonPart(row.reagent.id, row.preparation.name))) return { status: 'invalid', value: null, messages: ['Potent Poison only counts the seven named Reagent Parts.'] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Potent Poison requires a journal note.'] };
  const total = getRuleCardValue(input.card, 'delve') + identities.size * 2;
  // The mercenaries brew it either way.
  const inventory = consumeSelections(input.state.inventory, input.selections);
  if (total < 9) {
    const next = { ...input.state, inventory, activeDelve: null, movementBlocked: false, calendarDays: input.state.calendarDays + 1, journalEvents: [...input.state.journalEvents, journal(`${input.transactionId}:journal`, 'Potent Poison Failed', input.journalNote, 'player')] };
    return { status: 'resolved', value: commit(input.transactionId, next), messages: [] };
  }
  const value = finishSuccessfulDelve(input.transactionId, input.state, delve, { inventory, trinkets: input.state.trinkets + 5, carry: input.state.carry + 1, calendarDays: input.state.calendarDays + 1 }, input.journalNote);
  return { status: 'resolved', value, messages: [] };
};
