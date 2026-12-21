import type { EncounterRuntimeState, EngineInventoryItem } from './gameplay';
import type { EncounterChoice, EncounterDefinition, RuleEffect, StructuredRuleEffect } from './types';
import { encounterForagingPointMultiplier, isNegativeEncounterCondition } from './encounterConditionRuntime';
import { carriedTagTotal, matchesPrintedItemFilter, printedItemFilterKey } from './encounterItemFilter';

/** p.183 protects actual bear meetings, not text such as "bears fruit". */
export const applyBearDeference = (encounter: EncounterDefinition, conditions: readonly string[] = []): EncounterDefinition => {
  if (!conditions.includes('bear-lord-deference') || !['foraging-forest-m-spring', 'foraging-forest-bear-scurry'].includes(encounter.id)) return encounter;
  return { ...encounter, support: 'implemented', mandatoryEffects: [],
    prompt: '곰 영주를 치료한 소식이 전해졌습니다. 곰의 부정적 결과 대신, 거대한 곰이 예의를 보이는 만남을 말·그림·글로 남기세요. (p.183)',
    choices: [{ id: 'bear-deference', label: '곰의 경의 · 거대한 곰과의 만남 기록', effects: [], requiresJournal: true }] };
};

export interface EncounterExecutionInput {
  transactionId: string;
  encounter: EncounterDefinition;
  state: EncounterRuntimeState;
  choiceId?: string;
  journalNote?: string;
  journalAcknowledged?: boolean;
  protection?: 'negative' | 'all';
}

export interface EncounterExecutionOutcome {
  transactionId: string;
  nextState: EncounterRuntimeState;
  appliedEffectIds: string[];
  unresolvedEffects: StructuredRuleEffect[];
}

export interface EncounterExecutionResolution {
  status: 'resolved' | 'manual' | 'invalid';
  value: EncounterExecutionOutcome | null;
  messages: string[];
}

export interface EncounterChoiceAvailability {
  available: boolean;
  reasons: string[];
}

export const encounterChoiceAvailability = (
  choice: EncounterChoice,
  state: Pick<EncounterRuntimeState, 'reputation' | 'trinkets'> & {
    conditions?: readonly string[];
    travellingWithWagon?: boolean;
    /** Usable canonical Tool ids; omitted means Tool requirements are not checked. */
    availableToolIds?: readonly string[];
    inventory?: readonly EngineInventoryItem[];
    hasWatercraft?: boolean;
    canFly?: boolean;
    locationId?: string;
  }
): EncounterChoiceAvailability => {
  const requirements = choice.requirements;
  if (!requirements) return { available: true, reasons: [] };
  const reasons: string[] = [];
  if (typeof requirements.minGuildReputation === 'number' && state.reputation < requirements.minGuildReputation) {
    reasons.push(`Requires Guild Reputation ${requirements.minGuildReputation} or higher.`);
  }
  if (typeof requirements.maxGuildReputation === 'number' && state.reputation > requirements.maxGuildReputation) {
    reasons.push(`Requires Guild Reputation ${requirements.maxGuildReputation} or lower.`);
  }
  if (typeof requirements.minTrinkets === 'number' && state.trinkets < requirements.minTrinkets) {
    reasons.push(`Requires ${requirements.minTrinkets} Trinket(s).`);
  }
  if (requirements.requiredConditionId && !state.conditions?.includes(requirements.requiredConditionId)) {
    reasons.push(`Requires encounter condition: ${requirements.requiredConditionId}.`);
  }
  // Travel mode is a fact of the saved Wagon, not something the player declares; unknown means unchecked.
  if (typeof requirements.travellingWithWagon === 'boolean' && typeof state.travellingWithWagon === 'boolean'
    && requirements.travellingWithWagon !== state.travellingWithWagon) {
    reasons.push(requirements.travellingWithWagon ? 'Requires travelling with a Wagon.' : 'Requires travelling without a Wagon.');
  }
  if (requirements.requiredToolIds?.length && state.availableToolIds) {
    const missing = requirements.requiredToolIds.filter(toolId => !state.availableToolIds!.includes(toolId));
    if (missing.length > 0) reasons.push(`Requires Tool: ${missing.join(', ')}.`);
  }
  if (requirements.requiredItem && state.inventory
    && !state.inventory.some(item => matchesPrintedItemFilter(item, requirements.requiredItem))) {
    reasons.push(`Requires item: ${printedItemFilterKey(requirements.requiredItem)}.`);
  }
  if (requirements.minTagTotal && state.inventory) {
    const { tag, total } = requirements.minTagTotal;
    const carried = carriedTagTotal(state.inventory, tag);
    if (carried < total) reasons.push(`Requires carried ${tag} ${total}; has ${carried}.`);
  }
  if (requirements.requiresWatercraft && state.hasWatercraft === false) reasons.push('Requires a Coracle or adapted Wagon.');
  if (requirements.requiresFlight && state.canFly === false) reasons.push('Requires flight.');
  if (requirements.requiredConditionHere && state.locationId
    && !state.conditions?.includes(`${requirements.requiredConditionHere}:${state.locationId}`)) {
    reasons.push(`Requires encounter condition here: ${requirements.requiredConditionHere}.`);
  }
  return { available: reasons.length === 0, reasons };
};

const applyEffect = (state: EncounterRuntimeState, effect: RuleEffect): EncounterRuntimeState | null => {
  if (effect.type === 'modifyReputation') return { ...state, reputation: Math.max(0, state.reputation + effect.amount) };
  if (effect.type === 'modifyTrinkets') return { ...state, trinkets: Math.max(0, state.trinkets + effect.amount) };
  if (effect.type === 'markDays') return { ...state, calendarDays: Math.max(0, state.calendarDays + effect.amount) };
  if (effect.type === 'extendCalendar') return { ...state, calendarDaysAdded: (state.calendarDaysAdded || 0) + effect.amount };
  if (effect.type === 'modifyForagingPoints') {
    const amount = effect.amount > 0
      ? Math.floor(effect.amount * encounterForagingPointMultiplier(state.conditions, state.patient?.id))
      : effect.amount;
    return { ...state, foragingPoints: Math.max(0, state.foragingPoints + amount) };
  }
  if (effect.type === 'addItem') {
    return {
      ...state,
      inventory: [...state.inventory, {
        id: effect.itemId,
        name: effect.itemId,
        type: 'item',
        weight: 0,
        quantity: effect.quantity
      }]
    };
  }
  if (effect.type === 'removeItem') {
    let remaining = effect.quantity;
    return {
      ...state,
      inventory: state.inventory.filter(item => {
        if (remaining > 0 && item.id === effect.itemId) {
          remaining -= Math.max(1, item.quantity || 1);
          return false;
        }
        return true;
      })
    };
  }
  if (effect.type === 'blockMovement' || effect.type === 'requireLocalHelp') {
    return { ...state, movementBlocked: true, conditions: [...new Set([...state.conditions, effect.reason])] };
  }
  if (effect.type === 'addCondition') return { ...state, conditions: [...new Set([...state.conditions, effect.conditionId])] };
  if (effect.type === 'modifyTimer') {
    if (!state.patient) return state;
    const hours = Math.abs(effect.amount);
    if (effect.amount > 0) {
      const timers = state.patient.timers.map(timer => timer.status === 'active'
        ? { ...timer, current: timer.current + hours, maximum: Math.max(timer.maximum, timer.current + hours) }
        : timer);
      return { ...state, patient: { ...state.patient, timers } };
    }
    const timers = state.patient.timers.map(timer => {
      if (timer.status !== 'active') return timer;
      const current = Math.max(0, timer.current - hours);
      return { ...timer, current, status: current === 0 ? 'expired' as const : 'active' as const };
    });
    const timerById = new Map(timers.map(timer => [timer.id, timer]));
    const ailments = state.patient.ailments.map(ailment => ailment.status === 'active'
      && ailment.timerIds.some(timerId => timerById.get(timerId)?.status === 'expired')
      ? { ...ailment, status: 'failed' as const }
      : ailment);
    return { ...state, patient: { ...state.patient, timers, ailments } };
  }
  if (effect.type === 'unlockEntry') return { ...state, conditions: [...new Set([...state.conditions, `unlocked:${effect.entryId}`])] };
  return null;
};

const isNegativeEffect = (effect: RuleEffect): boolean => {
  if (effect.type === 'modifyReputation' || effect.type === 'modifyTrinkets' || effect.type === 'modifyForagingPoints') return effect.amount < 0;
  if (effect.type === 'markDays') return effect.amount > 0;
  if (effect.type === 'modifyTimer') return effect.amount < 0;
  return effect.type === 'removeItem'
    || effect.type === 'blockMovement'
    || effect.type === 'requireLocalHelp'
    || (effect.type === 'addCondition' && isNegativeEncounterCondition(effect.conditionId));
};

export const executeEncounter = (input: EncounterExecutionInput): EncounterExecutionResolution => {
  const protectedEncounter = applyBearDeference(input.encounter, input.state.conditions);
  if (protectedEncounter !== input.encounter) input = { ...input, encounter: protectedEncounter, choiceId: 'bear-deference' };
  if (!input.transactionId) return { status: 'invalid', value: null, messages: ['Encounter requires a transaction ID.'] };
  const choice = input.choiceId ? input.encounter.choices.find(candidate => candidate.id === input.choiceId) : undefined;
  if (input.choiceId && !choice) return { status: 'invalid', value: null, messages: [`Unknown encounter choice: ${input.choiceId}`] };
  if (input.encounter.choices.length > 0 && !choice) {
    return { status: 'manual', value: null, messages: ['Select one printed encounter choice before resolving.'] };
  }
  if (choice) {
    const availability = encounterChoiceAvailability(choice, input.state);
    if (!availability.available) return { status: 'invalid', value: null, messages: availability.reasons };
  }
  // A voluntary payment cannot silently succeed by clamping a negative
  // balance to zero. Forced losses still discard as much as the player has.
  const voluntaryTrinketCost = choice && /(?:\b(?:pay|trade|spend|give|buy|leave|swap)\b[^.]{0,80}\btrinkets?\b|장신구[^.]{0,50}(?:주고|남기고|바꾸고|엮고|지불|구매|거래)|(?:주고|남기고|바꾸고|엮고|지불|구매|거래)[^.]{0,50}장신구)/i.test(choice.label)
    ? choice.effects.reduce((sum, structured) => structured.support === 'implemented'
      && structured.effect.type === 'modifyTrinkets'
      && structured.effect.amount < 0
      ? sum + Math.abs(structured.effect.amount)
      : sum, 0)
    : 0;
  if (voluntaryTrinketCost > input.state.trinkets) {
    return { status: 'invalid', value: null, messages: [`This choice requires ${voluntaryTrinketCost} Trinket(s).`] };
  }

  const effects = [...input.encounter.mandatoryEffects, ...(choice?.effects || [])];
  let nextState = { ...input.state, inventory: [...input.state.inventory], conditions: [...input.state.conditions], appliedEffectIds: [...input.state.appliedEffectIds] };
  const appliedEffectIds: string[] = [];
  const unresolvedEffects: StructuredRuleEffect[] = [];
  effects.forEach((structured, index) => {
    const effectId = `${input.transactionId}:${choice?.id || 'mandatory'}:${index}`;
    if (nextState.appliedEffectIds.includes(effectId)) return;
    if (input.protection === 'all' || (input.protection === 'negative' && isNegativeEffect(structured.effect))) {
      nextState = { ...nextState, appliedEffectIds: [...nextState.appliedEffectIds, `${effectId}:protected`] };
      appliedEffectIds.push(`${effectId}:protected`);
      return;
    }
    if (structured.support !== 'implemented') {
      unresolvedEffects.push(structured);
      return;
    }
    const applied = applyEffect(nextState, structured.effect);
    if (!applied) {
      unresolvedEffects.push(structured);
      return;
    }
    nextState = { ...applied, appliedEffectIds: [...applied.appliedEffectIds, effectId] };
    appliedEffectIds.push(effectId);
  });
  if (input.protection !== 'all' && input.encounter.support !== 'implemented' && unresolvedEffects.length === 0 && !choice) {
    unresolvedEffects.push({
      support: input.encounter.support,
      effect: {
        type: 'customEffect',
        code: `PRINTED_${input.encounter.id}`,
        description: input.encounter.prompt
      }
    });
  }

  return {
    status: unresolvedEffects.length > 0 ? 'manual' : 'resolved',
    value: { transactionId: input.transactionId, nextState, appliedEffectIds, unresolvedEffects },
    messages: unresolvedEffects.length > 0
      ? ['Automatic effects were applied. Resolve the remaining printed effects manually.']
      : []
  };
};
